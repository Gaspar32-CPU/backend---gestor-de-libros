import test from 'node:test'
import assert from 'node:assert/strict'
import {
  diasHabilesRestantes,
  leerHorarios,
} from '../../services/diasHabiles.js'
import {
  elegirMensaje,
  renderizarMensaje,
} from '../../services/mensajesConfigurables.js'
import {
  UMBRALES,
  describirPlazo,
  enlaceLibro,
} from '../../services/avisosVencimiento.js'

// Lunes a viernes abierto, fin de semana cerrado.
const SEMANA = [0, 1, 2, 3, 4, 5, 6].map((dia) => ({
  dia,
  abierto: dia >= 1 && dia <= 5,
  apertura: '08:00',
  cierre: '17:00',
}))
const VIERNES = new Date(2026, 2, 6, 9, 0) // 6 de marzo de 2026
const LUNES = new Date(2026, 2, 9, 17, 0)

test('UT-BE-VEN-01 Del viernes al lunes falta 1 día hábil', () => {
  assert.equal(diasHabilesRestantes(VIERNES, LUNES, SEMANA), 1)
})

test('UT-BE-VEN-02 El fin de semana cerrado no cuenta', () => {
  const sabado = new Date(2026, 2, 7, 9, 0)
  assert.equal(diasHabilesRestantes(sabado, LUNES, SEMANA), 1)
})

test('UT-BE-VEN-03 Dos semanas laborales suman 10 días hábiles', () => {
  const lunes = new Date(2026, 2, 2, 9, 0)
  const venceViernes = new Date(2026, 2, 13, 17, 0)
  assert.equal(diasHabilesRestantes(lunes, venceViernes, SEMANA), 9)
  const domingo = new Date(2026, 2, 1, 9, 0)
  assert.equal(diasHabilesRestantes(domingo, venceViernes, SEMANA), 10)
})

test('UT-BE-VEN-04 El día del vencimiento faltan 0', () => {
  assert.equal(diasHabilesRestantes(LUNES, LUNES, SEMANA), 0)
})

test('UT-BE-VEN-05 Sin horarios, todos los días cuentan', () => {
  assert.equal(diasHabilesRestantes(VIERNES, LUNES, null), 3)
})

test('UT-BE-VEN-06 Los avisos son a 10 y a 1 día hábil', () => {
  assert.equal(UMBRALES.get(10), 'vencimiento_10_dias')
  assert.equal(UMBRALES.get(1), 'vencimiento_1_dia')
  assert.equal(UMBRALES.size, 2)
})

test('UT-BE-VEN-07 El texto sale de la configuración y se completa', () => {
  const plantilla = elegirMensaje(
    [
      {
        tipo: 'recordatorio_vencimiento',
        mensaje: '{lector}: {plazo}',
        activo: true,
      },
    ],
    'recordatorio_vencimiento',
    'defecto',
  )
  assert.equal(
    renderizarMensaje(plantilla, { lector: 'Ana', plazo: describirPlazo(10) }),
    'Ana: 10 días hábiles',
  )
  assert.equal(describirPlazo(1), '1 día hábil')
})

test('UT-BE-VEN-08 Sin configuración usa el texto por defecto; desactivado no avisa', () => {
  assert.equal(
    elegirMensaje(null, 'recordatorio_vencimiento', 'defecto'),
    'defecto',
  )
  assert.equal(
    elegirMensaje(
      [{ tipo: 'recordatorio_vencimiento', mensaje: 'x', activo: false }],
      'recordatorio_vencimiento',
      'defecto',
    ),
    null,
  )
})

test('UT-BE-VEN-09 El mail enlaza a la ficha del libro', () => {
  process.env.FRONTEND_URL = 'http://localhost:5173'
  assert.equal(enlaceLibro(42), 'http://localhost:5173/libro/42')
})

test('UT-BE-VEN-10 Horarios mal formados no cortan el job: se tratan como sin horarios', () => {
  assert.equal(leerHorarios('{esto no es json'), null)
  assert.deepEqual(leerHorarios('[{"dia":1,"abierto":true}]'), [
    { dia: 1, abierto: true },
  ])
  assert.equal(leerHorarios(SEMANA), SEMANA)
  assert.equal(diasHabilesRestantes(VIERNES, LUNES, leerHorarios('x')), 3)
})
