// services/avisosVencimiento.js
//
// Aviso por mail cuando se acerca la fecha de devolución de un libro: a
// 10 y a 1 día hábil del vencimiento (días hábiles = días en que la
// organización está abierta). Lo ejecuta una tarea diaria
// (jobs/avisosVencimientoJob.js).
//
// - El texto sale de la configuración de la organización
//   (mensajes_personalizados, tipo 'recordatorio_vencimiento').
// - Un mismo préstamo y umbral se avisa una sola vez: la fila en
//   `notificaciones` (id_prestamo + tipo + canal email) es la marca.
import { pool } from '../db.js'
import { escaparHtml } from './escaparHtml.js'
import { plantillaEmail } from './plantillaEmail.js'
import { diasHabilesRestantes } from './diasHabiles.js'
import { elegirMensaje, renderizarMensaje } from './mensajesConfigurables.js'
import { procesarEnvios } from './notificaciones.js'

export const TIPO_MENSAJE_VENCIMIENTO = 'recordatorio_vencimiento'

export const MENSAJE_VENCIMIENTO_POR_DEFECTO =
  'Hola {lector}, te recordamos que "{libro}" vence el {fecha_vencimiento} (faltan {plazo}). Devolvelo en {lugar_devolucion}.'

// Días hábiles que faltan -> tipo de notificación (ENUM de la tabla).
export const UMBRALES = new Map([
  [10, 'vencimiento_10_dias'],
  [1, 'vencimiento_1_dia'],
])

export function describirPlazo(dias) {
  return `${dias} ${dias === 1 ? 'día hábil' : 'días hábiles'}`
}

function formatearFecha(fecha) {
  const d = new Date(fecha)
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}/${d.getFullYear()}`
}

/** Link a la ficha del libro (KAN-233). */
export function enlaceLibro(idLibro) {
  return `${process.env.FRONTEND_URL}/libro/${idLibro}`
}

function htmlAviso(mensaje, link) {
  const cuerpo = `
    ${escaparHtml(mensaje)}
    <br /><br />
    <a href="${link}" style="display:inline-block; background-color:#12A594; color:#FFFFFF; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:bold;">Ver el libro</a>
    <br /><br />
    Si el botón no funciona, copiá este link en el navegador:<br />
    <span style="color:#8595A6; font-size:13px;">${link}</span>
  `
  return plantillaEmail({ titulo: 'Se acerca la fecha de devolución', cuerpo })
}

/**
 * Marca el aviso como enviado para ese préstamo y umbral (un envío que falló,
 * estado 'error', no cuenta: se reintenta en la próxima corrida). Devuelve el id
 * de la notificación, o null si ya existía (evita duplicados aunque el job
 * corra dos veces el mismo día).
 */
async function reservarAviso({ idUsuario, idPrestamo, tipo, mensaje }) {
  const [resultado] = await pool.query(
    `INSERT INTO notificaciones (id_usuario, id_prestamo, tipo, canal, mensaje, estado)
     SELECT ?, ?, ?, 'email', ?, 'pendiente' FROM DUAL
     WHERE NOT EXISTS (
       SELECT 1 FROM notificaciones
       WHERE id_prestamo = ? AND tipo = ? AND canal = 'email'
         AND estado <> 'error'
     )`,
    [idUsuario, idPrestamo, tipo, mensaje, idPrestamo, tipo],
  )
  return resultado.affectedRows === 1 ? resultado.insertId : null
}

/**
 * Revisa los préstamos activos y manda los avisos que correspondan hoy.
 * Devuelve cuántos mails salieron y el detalle de cada aviso, para el log
 * del job.
 *
 * `ahora` permite probar con otra fecha. Con { simular: true } hace todo el
 * cálculo pero no guarda ni envía nada (script `npm run job:vencimiento`).
 */
export async function enviarAvisosVencimiento(
  ahora = new Date(),
  { simular = false } = {},
) {
  const [prestamos] = await pool.query(
    `SELECT p.id, p.id_libro, p.id_usuario, p.fecha_devolucion_esperada,
            l.titulo,
            u.nombre, u.email, u.activo, u.notificaciones_activadas,
            c.horarios, c.mensajes_personalizados, c.lugar_retiro, c.lugar_devolucion
     FROM prestamos p
     JOIN libros l ON l.id = p.id_libro
     JOIN usuarios u ON u.id = p.id_usuario
     LEFT JOIN configuraciones c ON c.id_organizacion = p.id_organizacion
     WHERE p.estado = 'activo' AND p.fecha_devolucion_esperada >= ?`,
    [new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())],
  )

  const envios = []
  const avisos = []
  for (const prestamo of prestamos) {
    const restantes = diasHabilesRestantes(
      ahora,
      prestamo.fecha_devolucion_esperada,
      typeof prestamo.horarios === 'string'
        ? JSON.parse(prestamo.horarios)
        : prestamo.horarios,
    )
    const tipo = UMBRALES.get(restantes)
    if (!tipo) continue
    if (!prestamo.email || !prestamo.activo) continue
    if (!prestamo.notificaciones_activadas) continue

    const plantilla = elegirMensaje(
      prestamo.mensajes_personalizados,
      TIPO_MENSAJE_VENCIMIENTO,
      MENSAJE_VENCIMIENTO_POR_DEFECTO,
    )
    if (!plantilla) continue

    const mensaje = renderizarMensaje(plantilla, {
      lector: prestamo.nombre,
      libro: prestamo.titulo,
      fecha_vencimiento: formatearFecha(prestamo.fecha_devolucion_esperada),
      plazo: describirPlazo(restantes),
      dias: restantes,
      lugar_devolucion:
        prestamo.lugar_devolucion ?? prestamo.lugar_retiro ?? 'la biblioteca',
    })

    const enlace = enlaceLibro(prestamo.id_libro)
    if (simular) {
      avisos.push({ para: prestamo.email, tipo, mensaje, enlace })
      continue
    }

    const idNotificacion = await reservarAviso({
      idUsuario: prestamo.id_usuario,
      idPrestamo: prestamo.id,
      tipo,
      mensaje,
    })
    if (!idNotificacion) continue

    avisos.push({ para: prestamo.email, tipo, mensaje, enlace })
    envios.push({
      idNotificacion,
      para: prestamo.email,
      asunto: 'Se acerca la fecha de devolución de tu libro',
      html: htmlAviso(mensaje, enlace),
    })
  }

  const enviados = await procesarEnvios(envios)
  return { enviados, fallidos: envios.length - enviados, avisos }
}
