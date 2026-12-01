// jobs/avisosVencimientoJob.js
//
// Tarea diaria que dispara los avisos de vencimiento de préstamos.
// AVISOS_VENCIMIENTO_CRON cambia el horario (por defecto, 08:00 todos los
// días); AVISOS_VENCIMIENTO_ACTIVO=false la apaga (útil en local o en tests).
import cron from 'node-cron'
import { enviarAvisosVencimiento } from '../services/avisosVencimiento.js'

const HORARIO_POR_DEFECTO = '0 8 * * *'

export function iniciarJobAvisosVencimiento() {
  if (process.env.AVISOS_VENCIMIENTO_ACTIVO === 'false') return null

  const horario = process.env.AVISOS_VENCIMIENTO_CRON || HORARIO_POR_DEFECTO
  return cron.schedule(horario, async () => {
    try {
      const { enviados, fallidos } = await enviarAvisosVencimiento()
      console.log(
        `[avisos-vencimiento] avisos enviados: ${enviados}, fallidos: ${fallidos}`,
      )
    } catch (err) {
      console.error('[avisos-vencimiento] falló la tarea diaria:', err)
    }
  })
}
