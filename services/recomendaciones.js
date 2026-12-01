// services/recomendaciones.js
//
// Newsletter por mail: cada ~30 días se le recomienda a cada lector el libro
// mejor puntuado de su biblioteca que todavía no conoce. Lo ejecuta una
// tarea diaria (jobs/recomendacionesJob.js).
//
// - Los textos van fijos en el código (no son configurables).
// - Cada organización puede apagar el mail con
//   configuraciones.enviar_recomendaciones.
// - Reciben el mail los usuarios de rol lector, activos y con las
//   notificaciones activadas.
// - La notificación (tipo 'recomendacion') guarda el libro y el mail enlaza
//   a su ficha (KAN-233).
import { pool } from '../db.js'
import { escaparHtml } from './escaparHtml.js'
import { plantillaEmail } from './plantillaEmail.js'
import { procesarEnvios } from './notificaciones.js'

// Días que tienen que pasar entre una recomendación y la siguiente.
export const DIAS_ENTRE_RECOMENDACIONES = 30

export const ASUNTO_RECOMENDACION = 'Tu recomendación del mes en Bookly'

/** Link a la ficha del libro (KAN-233). */
export function enlaceLibro(idLibro) {
  return `${process.env.FRONTEND_URL}/libro/${idLibro}`
}

/** Texto fijo del aviso. */
export function armarMensajeRecomendacion({ nombre, titulo, autor, promedio }) {
  return `Hola ${nombre}, este mes te recomendamos "${titulo}" de ${autor}, uno de los libros mejor puntuados de tu biblioteca (${Number(promedio).toFixed(1)} de 5).`
}

function htmlRecomendacion(mensaje, link) {
  const cuerpo = `
    ${escaparHtml(mensaje)}
    <br /><br />
    <a href="${link}" style="display:inline-block; background-color:#12A594; color:#FFFFFF; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:bold;">Ver el libro</a>
    <br /><br />
    Si el botón no funciona, copiá este link en el navegador:<br />
    <span style="color:#8595A6; font-size:13px;">${link}</span>
  `
  return plantillaEmail({ titulo: 'Un libro para vos', cuerpo })
}

/**
 * Primer libro del ranking (ya ordenado de mejor a peor) que el usuario no
 * tiene excluido (ya recomendado o ya pedido). Devuelve undefined si no hay.
 */
export function elegirLibroParaUsuario(ranking, excluidos) {
  return ranking.find((libro) => !excluidos.has(libro.id))
}

/**
 * Ranking de la organización: libros no eliminados, con stock y al menos
 * una reseña, del mejor promedio al peor (desempata por más reseñas).
 */
async function rankingDeOrganizacion(idOrganizacion) {
  const [filas] = await pool.query(
    `SELECT l.id, l.titulo, l.autor, AVG(r.calificacion) AS promedio
     FROM libros l
     JOIN resenas r ON r.id_libro = l.id
     WHERE l.id_organizacion = ? AND l.eliminado = FALSE AND l.stock > 0
     GROUP BY l.id, l.titulo, l.autor
     ORDER BY promedio DESC, COUNT(r.id) DESC, l.id ASC`,
    [idOrganizacion],
  )
  return filas
}

/**
 * Libros que no se le deben recomendar a cada usuario (ya recomendados o ya
 * pedidos), de todos los lectores juntos en una sola consulta para no hacer
 * una por lector. Devuelve un Map idUsuario -> Set de ids de libro.
 */
async function librosExcluidos(idsUsuarios) {
  const excluidos = new Map(idsUsuarios.map((id) => [id, new Set()]))
  if (idsUsuarios.length === 0) return excluidos

  const [filas] = await pool.query(
    `SELECT id_usuario, id_libro FROM notificaciones
       WHERE id_usuario IN (?) AND tipo = 'recomendacion'
         AND id_libro IS NOT NULL AND estado <> 'error'
     UNION
     SELECT id_usuario, id_libro FROM prestamos WHERE id_usuario IN (?)`,
    [idsUsuarios, idsUsuarios],
  )
  for (const { id_usuario, id_libro } of filas) {
    excluidos.get(id_usuario).add(id_libro)
  }
  return excluidos
}

/**
 * Guarda la notificación si el usuario no recibió otra recomendación en los
 * últimos DIAS_ENTRE_RECOMENDACIONES días. Devuelve el id o null si todavía
 * no corresponde (evita duplicados aunque el job corra dos veces). Un envío
 * que falló (estado 'error') no cuenta: se reintenta en la próxima corrida.
 */
async function reservarRecomendacion({ idUsuario, idLibro, mensaje }) {
  const [resultado] = await pool.query(
    `INSERT INTO notificaciones (id_usuario, id_libro, tipo, canal, mensaje, estado)
     SELECT ?, ?, 'recomendacion', 'email', ?, 'pendiente' FROM DUAL
     WHERE NOT EXISTS (
       SELECT 1 FROM notificaciones
       WHERE id_usuario = ? AND tipo = 'recomendacion' AND canal = 'email'
         AND estado <> 'error'
         AND fecha_envio > DATE_SUB(NOW(), INTERVAL ? DAY)
     )`,
    [idUsuario, idLibro, mensaje, idUsuario, DIAS_ENTRE_RECOMENDACIONES],
  )
  return resultado.affectedRows === 1 ? resultado.insertId : null
}

/**
 * Manda las recomendaciones que correspondan hoy. Devuelve cuántos mails
 * salieron, cuántos fallaron y el detalle de cada aviso, para el log del job.
 *
 * Con { simular: true } hace todo el cálculo pero no guarda ni envía nada:
 * sirve para ver a quién le llegaría qué (script `npm run job:recomendaciones`).
 */
export async function enviarRecomendaciones({ simular = false } = {}) {
  const [lectores] = await pool.query(
    `SELECT u.id, u.id_organizacion, u.nombre, u.email
     FROM usuarios u
     LEFT JOIN configuraciones c ON c.id_organizacion = u.id_organizacion
     WHERE u.rol = 'lector' AND u.activo = 1 AND u.notificaciones_activadas = 1
       AND u.email IS NOT NULL
       AND COALESCE(c.enviar_recomendaciones, 1) = 1
       AND NOT EXISTS (
         SELECT 1 FROM notificaciones n
         WHERE n.id_usuario = u.id AND n.tipo = 'recomendacion'
           AND n.canal = 'email'
           AND n.estado <> 'error'
           AND n.fecha_envio > DATE_SUB(NOW(), INTERVAL ? DAY)
       )`,
    [DIAS_ENTRE_RECOMENDACIONES],
  )

  // El ranking es el mismo para todos los lectores de una organización, y las
  // exclusiones se traen una sola vez para todos los lectores.
  const excluidos = await librosExcluidos(lectores.map((l) => l.id))
  const rankings = new Map()
  const envios = []
  const avisos = []

  for (const lector of lectores) {
    if (!rankings.has(lector.id_organizacion)) {
      rankings.set(
        lector.id_organizacion,
        await rankingDeOrganizacion(lector.id_organizacion),
      )
    }
    const libro = elegirLibroParaUsuario(
      rankings.get(lector.id_organizacion),
      excluidos.get(lector.id),
    )
    if (!libro) continue

    const mensaje = armarMensajeRecomendacion({
      nombre: lector.nombre,
      titulo: libro.titulo,
      autor: libro.autor,
      promedio: libro.promedio,
    })
    const enlace = enlaceLibro(libro.id)
    if (simular) {
      avisos.push({ para: lector.email, mensaje, enlace })
      continue
    }

    const idNotificacion = await reservarRecomendacion({
      idUsuario: lector.id,
      idLibro: libro.id,
      mensaje,
    })
    if (!idNotificacion) continue

    avisos.push({ para: lector.email, mensaje, enlace })
    envios.push({
      idNotificacion,
      para: lector.email,
      asunto: ASUNTO_RECOMENDACION,
      html: htmlRecomendacion(mensaje, enlace),
    })
  }

  const enviados = await procesarEnvios(envios)
  return { enviados, fallidos: envios.length - enviados, avisos }
}
