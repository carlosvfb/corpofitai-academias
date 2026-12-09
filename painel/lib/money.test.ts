import test from 'node:test'
import assert from 'node:assert/strict'
import { reaisToCents, formatBRL, currentPeriod, today } from './money.ts'

test('reads Brazilian and dotted amounts into whole centavos', () => {
  assert.equal(reaisToCents('89,90'), 8990)
  assert.equal(reaisToCents('1.234,56'), 123456)
  assert.equal(reaisToCents('89.90'), 8990)
  assert.equal(reaisToCents(' 100 '), 10000)
})

test('empty or non-numeric text is NaN', () => {
  assert.ok(Number.isNaN(reaisToCents('')))
  assert.ok(Number.isNaN(reaisToCents('abc')))
})

test('formats centavos as reais', () => {
  assert.match(formatBRL(9990), /99,90/)
})

test('month and day come from the clock in UTC', () => {
  const d = new Date('2026-12-09T12:00:00Z')
  assert.equal(currentPeriod(d), '2026-12')
  assert.equal(today(d), '2026-12-09')
})
