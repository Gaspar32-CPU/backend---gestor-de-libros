// scripts/ejecutar-aviso-vencimiento.js
//
// Ejecuta una vez, a mano, la tarea de avisos de vencimiento (la misma que
// corre el cron todos los días), para poder probarla sin esperar.
//
//   npm run job:vencimiento -- --simular                 muestra a quién le
//                                                        llegaría qué, sin
//                                                        guardar ni enviar
//   npm run job:vencimiento -- --fecha=2026-12-10        simula que "hoy" es
//                                                        esa fecha
//   npm run job:vencimiento                              ejecuta de verdad
//
// Ojo: cada préstamo se avisa una sola vez por umbral (10 y 1 día hábil).
// Para volver a probar el mismo préstamo hay que borrar su aviso:
//   DELETE FROM notificaciones
//   WHERE id_prestamo = ? AND tipo IN ('vencimiento_10_dias','vencimiento_1_dia');
import 'dotenv/config'
import { pool } from '../db.js'
import { enviarAvisosVencimiento } from '../services/avisosVencimiento.js'

const simular = process.argv.includes('--simular')
const argFecha = process.argv
  .find((arg) => arg.startsWith('--fecha='))
  ?.slice('--fecha='.length)

let ahora = new Date()
if (argFecha) {
  const [anio, mes, dia] = argFecha.split('-').map(Number)
  ahora = new Date(anio, mes - 1, dia, 8, 0)
  if (!anio || !mes || !dia || Number.isNaN(ahora.getTime())) {
    console.error('Fecha inválida. Usá --fecha=AAAA-MM-DD, por ej. 2026-12-10')
    process.exit(1)
  }
}

try {
  const { enviados, fallidos, avisos } = await enviarAvisosVencimiento(ahora, {
    simular,
  })
  console.log(`Fecha tomada como hoy: ${ahora.toLocaleDateString('es-AR')}`)
  for (const aviso of avisos) {
    console.log(
      `\n→ ${aviso.para} [${aviso.tipo}]\n  ${aviso.mensaje}\n  ${aviso.enlace}`,
    )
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
  console.error('Falló la tarea de avisos de vencimiento:', err)
  process.exitCode = 1
} finally {
  await pool.end()
}
