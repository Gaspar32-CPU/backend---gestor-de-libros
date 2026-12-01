import test from 'node:test'
import assert from 'node:assert/strict'
import {
  armarMensajeRecomendacion,
  elegirLibroParaUsuario,
  enlaceLibro,
  DIAS_ENTRE_RECOMENDACIONES,
} from '../../services/recomendaciones.js'

const RANKING = [
  { id: 7, titulo: 'Mejor', autor: 'A', promedio: 4.9 },
  { id: 3, titulo: 'Segundo', autor: 'B', promedio: 4.5 },
  { id: 9, titulo: 'Tercero', autor: 'C', promedio: 4.0 },
]

test('UT-BE-REC-01 Recomienda el libro de mejor rating', () => {
  assert.equal(elegirLibroParaUsuario(RANKING, new Set()).id, 7)
})

test('UT-BE-REC-02 No repite un libro ya recomendado o ya pedido', () => {
  assert.equal(elegirLibroParaUsuario(RANKING, new Set([7])).id, 3)
  assert.equal(elegirLibroParaUsuario(RANKING, new Set([7, 3])).id, 9)
})

test('UT-BE-REC-03 Sin libros nuevos para recomendar no hay recomendación', () => {
  assert.equal(elegirLibroParaUsuario(RANKING, new Set([7, 3, 9])), undefined)
  assert.equal(elegirLibroParaUsuario([], new Set()), undefined)
})

test('UT-BE-REC-04 El texto es fijo y muestra el rating', () => {
  assert.equal(
    armarMensajeRecomendacion({
      nombre: 'Ana',
      titulo: 'Mejor',
      autor: 'A',
      promedio: '4.9000',
    }),
    'Hola Ana, este mes te recomendamos "Mejor" de A, uno de los libros mejor puntuados de tu biblioteca (4.9 de 5).',
  )
})

test('UT-BE-REC-05 El mail enlaza a la ficha del libro', () => {
  process.env.FRONTEND_URL = 'http://localhost:5173'
  assert.equal(enlaceLibro(7), 'http://localhost:5173/libro/7')
})

test('UT-BE-REC-06 La frecuencia es de 30 días', () => {
  assert.equal(DIAS_ENTRE_RECOMENDACIONES, 30)
})
