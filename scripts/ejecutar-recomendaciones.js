// scripts/ejecutar-recomendaciones.js
//
// Ejecuta una vez, a mano, la tarea de recomendaciones por mail (la misma
// que corre el cron todos los días), para poder probarla sin esperar.
//
//   npm run job:recomendaciones -- --simular   muestra a quién le llegaría qué,
//                                              sin guardar ni enviar nada
//   npm run job:recomendaciones                ejecuta de verdad (envía mails)
//
// Ojo: cada lector recibe como máximo un mail cada 30 días. Para volver a
// probar con el mismo usuario hay que borrar su fila de recomendación:
//   DELETE FROM notificaciones WHERE tipo = 'recomendacion' AND id_usuario = ?;
import 'dotenv/config'
import { pool } from '../db.js'
import { enviarRecomendaciones } from '../services/recomendaciones.js'

const simular = process.argv.includes('--simular')

try {
  const { enviados, fallidos, avisos } = await enviarRecomendaciones({
    simular,
  })
  for (const aviso of avisos) {
    console.log(`\n→ ${aviso.para}\n  ${aviso.mensaje}\n  ${aviso.enlace}`)
  }
  console.log(
    simular
      ? `\n[simulación] avisos que se enviarían: ${avisos.length} (no se guardó ni envió nada)`
      : `\nMails enviados: ${enviados}` +
          (fallidos
            ? ` · fallidos: ${fallidos} (se reintentan en la próxima corrida)`
            : ''),
  )
} catch (err) {
  console.error('Falló la tarea de recomendaciones:', err)
  process.exitCode = 1
} finally {
  await pool.end()
}
