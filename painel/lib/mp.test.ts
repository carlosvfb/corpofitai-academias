import { test } from 'node:test'
import assert from 'node:assert/strict'
import { debitActions, debitLine, cpfDigits, shortDate, type StudentDebit } from './mp.ts'

const base: StudentDebit = { studentId: 's1', name: 'Ana', email: 'a@x', planName: 'Mensal', status: 'ACTIVE', price: 12990, subscription: null }
const sub = (status: string, extra = {}) => ({ ...base, subscription: { status, amountCents: 12990, nextPaymentDate: '2027-01-20T12:00:00Z', lastChargedDate: '', chargedCount: 0, initPoint: '', createdAt: 1, syncedAt: 1, ...extra } }) as StudentDebit

test('actions follow the subscription state', () => {
  assert.deepEqual(debitActions(base), ['qr', 'card', 'link'])
  assert.deepEqual(debitActions({ ...base, price: 0 }), [])
  assert.deepEqual(debitActions(sub('pending')), ['qr', 'card', 'link', 'cancel'])
  assert.deepEqual(debitActions(sub('authorized')), ['pause', 'cancel'])
  assert.deepEqual(debitActions(sub('paused')), ['reactivate', 'cancel'])
  assert.deepEqual(debitActions(sub('cancelled')), ['qr', 'card', 'link'])
})

test('the line shows the next charge only when active', () => {
  assert.match(debitLine(sub('authorized')), /próxima cobrança 20\/01\/2027/)
  assert.equal(debitLine(sub('paused')), 'Débito pausado')
  assert.match(debitLine({ ...base, price: 0 }), /plano com valor/)
})

test('cpf needs 11 digits', () => {
  assert.equal(cpfDigits('123.456.789-09'), '12345678909')
  assert.equal(cpfDigits('123'), '')
  assert.equal(shortDate(''), '')
})
