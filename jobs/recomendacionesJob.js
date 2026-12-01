// jobs/recomendacionesJob.js
//
// Tarea diaria del newsletter de recomendaciones. Corre todos los días y
// cada lector recibe el mail una vez cada 30 días (la regla vive en
// services/recomendaciones.js). RECOMENDACIONES_CRON cambia el horario (por
// defecto, 10:00); RECOMENDACIONES_ACTIVO=false la apaga.
import cron from 'node-cron'
import { enviarRecomendaciones } from '../services/recomendaciones.js'

const HORARIO_POR_DEFECTO = '0 10 * * *'

export function iniciarJobRecomendaciones() {
  if (process.env.RECOMENDACIONES_ACTIVO === 'false') return null

  const horario = process.env.RECOMENDACIONES_CRON || HORARIO_POR_DEFECTO
  return cron.schedule(horario, async () => {
    try {
      const { enviados, fallidos } = await enviarRecomendaciones()
      console.log(
        `[recomendaciones] mails enviados: ${enviados}, fallidos: ${fallidos}`,
      )
    } catch (err) {
      console.error('[recomendaciones] falló la tarea diaria:', err)
    }
  })
}
