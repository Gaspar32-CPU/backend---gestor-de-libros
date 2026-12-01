import test from 'node:test'
import assert from 'node:assert/strict'
import {
  armarLimite,
  elegirMensajeLimite,
  renderizarMensaje,
  ESTADOS_CUENTAN_PARA_LIMITE,
  LIMITE_POR_DEFECTO,
  MENSAJE_LIMITE_POR_DEFECTO,
} from '../../services/limitePrestamos.js'

test('UT-BE-LIM-01 Informa cuántos libros tiene y cuántos más puede pedir', () => {
  assert.deepEqual(armarLimite(5, 6), {
    activos: 5,
    maximo: 6,
    restantes: 1,
    alcanzado: false,
  })
})

test('UT-BE-LIM-02 Al llegar al máximo queda alcanzado y sin restantes', () => {
  assert.deepEqual(armarLimite(6, 6), {
    activos: 6,
    maximo: 6,
    restantes: 0,
    alcanzado: true,
  })
})

test('UT-BE-LIM-03 Si el límite baja por debajo de lo pedido, restantes no es negativo', () => {
  const limite = armarLimite(4, 3)
  assert.equal(limite.restantes, 0)
  assert.equal(limite.alcanzado, true)
})

test('UT-BE-LIM-04 Sin configuración usa el límite por defecto', () => {
  assert.equal(armarLimite(0, undefined).maximo, LIMITE_POR_DEFECTO)
})

test('UT-BE-LIM-05 pendiente_retiro cuenta como activo para el límite', () => {
  assert.ok(ESTADOS_CUENTAN_PARA_LIMITE.includes('pendiente_retiro'))
  assert.ok(!ESTADOS_CUENTAN_PARA_LIMITE.includes('devuelto'))
  assert.ok(!ESTADOS_CUENTAN_PARA_LIMITE.includes('cancelado'))
})

test('UT-BE-LIM-06 El texto sale de la configuración de la organización', () => {
  const mensajes = [
    {
      tipo: 'limite_libros',
      mensaje: '{lector}: {limite} libros',
      activo: true,
    },
  ]
  assert.equal(elegirMensajeLimite(mensajes), '{lector}: {limite} libros')
})

test('UT-BE-LIM-07 Sin texto configurado usa el mensaje por defecto', () => {
  assert.equal(elegirMensajeLimite(null), MENSAJE_LIMITE_POR_DEFECTO)
  assert.equal(elegirMensajeLimite([]), MENSAJE_LIMITE_POR_DEFECTO)
})

test('UT-BE-LIM-08 Si la organización desactiva el mensaje no se avisa', () => {
  const mensajes = [{ tipo: 'limite_libros', mensaje: 'x', activo: false }]
  assert.equal(elegirMensajeLimite(mensajes), null)
})

test('UT-BE-LIM-09 Reemplaza variables y deja visibles las desconocidas', () => {
  assert.equal(
    renderizarMensaje('Hola {lector}, {limite} libros {otra}', {
      lector: 'Ana',
      limite: 6,
    }),
    'Hola Ana, 6 libros {otra}',
  )
})
