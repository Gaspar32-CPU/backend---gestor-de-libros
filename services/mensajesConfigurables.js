// services/mensajesConfigurables.js
//
// Textos de avisos que cada organización puede cambiar
// (configuraciones.mensajes_personalizados: [{ tipo, mensaje, activo }]).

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
 * Texto configurado para un tipo de aviso. Devuelve null si la
 * organización lo desactivó (activo: false) y el texto por defecto si nunca
 * lo configuró.
 */
export function elegirMensaje(mensajesPersonalizados, tipo, porDefecto) {
  let lista = mensajesPersonalizados
  if (typeof lista === 'string') {
    try {
      lista = JSON.parse(lista)
    } catch {
      lista = null
    }
  }
  if (!Array.isArray(lista)) lista = []

  const guardado = lista.find((m) => m?.tipo === tipo)
  if (!guardado) return porDefecto
  if (!guardado.activo) return null
  return guardado.mensaje || porDefecto
}
