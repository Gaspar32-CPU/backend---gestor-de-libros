// services/limitePrestamos.js
//
// Límite de libros pedidos por usuario (configuraciones.max_libros_por_usuario)
// y aviso in-app cuando se alcanza. Ni el límite ni el texto del aviso van
// hardcodeados por organización: salen de la tabla configuraciones
// (KAN-214); acá solo viven los valores por defecto.
import { pool } from '../db.js'

// Estados en los que un libro cuenta como "pedido" para el límite.
// pendiente_retiro cuenta como activo.
export const ESTADOS_CUENTAN_PARA_LIMITE = [
  'pendiente_retiro',
  'activo',
  'atrasado',
]

// Se usa solo si la organización todavía no tiene fila en configuraciones.
export const LIMITE_POR_DEFECTO = 5

// Tipo dentro de configuraciones.mensajes_personalizados.
export const TIPO_MENSAJE_LIMITE = 'limite_libros'

export const MENSAJE_LIMITE_POR_DEFECTO =
  'Hola {lector}, llegaste al límite de {limite} libros pedidos. Devolvé alguno para pedir otro.'

/**
 * Arma el resumen del límite: { activos, maximo, restantes, alcanzado }.
 * "restantes" nunca es negativo (si la organización baja el límite por
 * debajo de lo que el usuario ya tiene, queda en 0).
 */
export function armarLimite(activos, maximo) {
  const cantidad = Number(activos) || 0
  const tope = Number(maximo) || LIMITE_POR_DEFECTO
  return {
    activos: cantidad,
    maximo: tope,
    restantes: Math.max(tope - cantidad, 0),
    alcanzado: cantidad >= tope,
  }
}

/**
 * Reemplaza {variable} por su valor. Una variable desconocida se deja tal
 * cual para que el error de la plantilla sea visible en vez de silencioso.
 */
export function renderizarMensaje(plantilla, variables) {
  return String(plantilla).replace(/\{(\w+)\}/g, (completo, clave) =>
    Object.hasOwn(variables, clave) ? String(variables[clave]) : completo,
  )
}

/**
 * Devuelve el texto configurado por la organización para el aviso de
 * límite, o null si lo desactivó (activo: false). Sin configurar, usa el
 * mensaje por defecto.
 */
export function elegirMensajeLimite(mensajesPersonalizados) {
  let lista = mensajesPersonalizados
  if (typeof lista === 'string') {
    try {
      lista = JSON.parse(lista)
    } catch {
      lista = null
    }
  }
  if (!Array.isArray(lista)) lista = []
  const guardado = lista.find((m) => m?.tipo === TIPO_MENSAJE_LIMITE)
  if (!guardado) return MENSAJE_LIMITE_POR_DEFECTO
  if (!guardado.activo) return null
  return guardado.mensaje || MENSAJE_LIMITE_POR_DEFECTO
}

/** Cuántos libros tiene pedidos el usuario (cuentan los pendientes de retiro). */
export async function contarPrestamosActivos(idUsuario, conexion = pool) {
  const [[{ activos }]] = await conexion.query(
    `SELECT COUNT(*) AS activos FROM prestamos
     WHERE id_usuario = ? AND estado IN (?)`,
    [idUsuario, ESTADOS_CUENTAN_PARA_LIMITE],
  )
  return Number(activos)
}

/** Límite de la organización (lo configurable), con valor por defecto. */
export async function obtenerMaximoLibros(idOrganizacion) {
  const [[configuracion]] = await pool.query(
    'SELECT max_libros_por_usuario FROM configuraciones WHERE id_organizacion = ?',
    [idOrganizacion],
  )
  return configuracion?.max_libros_por_usuario ?? LIMITE_POR_DEFECTO
}

/**
 * Se dispara apenas el usuario llega al límite al pedir un libro: guarda
 * una notificación in-app (canal 'sistema', sin email) que enlaza al
 * préstamo/libro que lo hizo llegar. Devuelve la notificación para que el
 * endpoint la incluya en su respuesta, o null si no corresponde avisar
 * (el usuario desactivó las notificaciones o la organización apagó este
 * mensaje).
 */
export async function notificarLimiteAlcanzado({
  idUsuario,
  idPrestamo,
  idLibro,
  maximo,
  mensajesPersonalizados,
}) {
  const plantilla = elegirMensajeLimite(mensajesPersonalizados)
  if (!plantilla) return null

  const [[[usuario]], [[libro]]] = await Promise.all([
    pool.query(
      'SELECT nombre, activo, notificaciones_activadas FROM usuarios WHERE id = ?',
      [idUsuario],
    ),
    pool.query('SELECT titulo FROM libros WHERE id = ?', [idLibro]),
  ])
  if (!usuario?.activo || !usuario?.notificaciones_activadas) return null

  const mensaje = renderizarMensaje(plantilla, {
    lector: usuario.nombre,
    libro: libro?.titulo ?? 'un libro',
    limite: maximo,
  })

  const [resultado] = await pool.query(
    `INSERT INTO notificaciones (id_usuario, id_prestamo, tipo, canal, mensaje, estado, enviado_en)
     VALUES (?, ?, 'limite_alcanzado', 'sistema', ?, 'enviado', NOW())`,
    [idUsuario, idPrestamo, mensaje],
  )

  return {
    id: resultado.insertId,
    tipo: 'limite_alcanzado',
    mensaje,
    id_prestamo: idPrestamo,
    id_libro: idLibro,
    // Ruta del front a la ficha del libro (KAN-233).
    enlace: `/libro/${idLibro}`,
  }
}
