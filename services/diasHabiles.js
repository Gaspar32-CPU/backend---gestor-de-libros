// services/diasHabiles.js
//
// Días hábiles = los días en que la organización está abierta
// (configuraciones.horarios: [{ dia: 0-6, abierto, apertura, cierre }]).
// Si la organización no configuró horarios (o no tiene ningún día abierto),
// todos los días cuentan, igual que en calcularDevolucion.

function inicioDelDia(fecha) {
  const d = new Date(fecha)
  d.setHours(0, 0, 0, 0)
  return d
}

/**
 * Cuántos días hábiles faltan para el vencimiento, sin contar hoy y
 * contando el día del vencimiento. Ej.: si vence el lunes (abierto) y hoy
 * es viernes (abierto), faltan 1; si vence hoy, faltan 0.
 */
export function diasHabilesRestantes(hoy, vencimiento, horarios) {
  const abiertos = Array.isArray(horarios)
    ? new Set(horarios.filter((h) => h?.abierto).map((h) => Number(h.dia)))
    : new Set()
  const todosAbiertos = abiertos.size === 0

  const fin = inicioDelDia(vencimiento)
  const dia = inicioDelDia(hoy)
  let restantes = 0
  for (
    dia.setDate(dia.getDate() + 1);
    dia <= fin;
    dia.setDate(dia.getDate() + 1)
  ) {
    if (todosAbiertos || abiertos.has(dia.getDay())) restantes++
  }
  return restantes
}
