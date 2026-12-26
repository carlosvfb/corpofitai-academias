import { test } from 'node:test'
import assert from 'node:assert/strict'
import { studentActions, PAYMENT_METHOD, PAYMENT_METHOD_LABEL } from './labels.ts'

test('nobody activates a student by hand before the month is paid', () => {
  assert.deepEqual(studentActions('ENROLLED').map(a => a[0]), ['CANCELLED'])
  assert.deepEqual(studentActions('ENROLLED', true).map(a => a[0]), ['ACTIVE', 'CANCELLED'])
  assert.deepEqual(studentActions('SUSPENDED').map(a => a[0]), ['CANCELLED'])
  assert.deepEqual(studentActions('ACTIVE').map(a => a[0]), ['SUSPENDED', 'CANCELLED'])
  assert.deepEqual(studentActions('CANCELLED'), [['ENROLLED', 'Rematricular']])
})

test('the card debit has a label but cannot be picked by hand', () => {
  assert.equal(PAYMENT_METHOD_LABEL.MERCADOPAGO, 'Cartão · Mercado Pago')
  assert.equal('MERCADOPAGO' in PAYMENT_METHOD, false)
})
