import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isMinorBirth } from './minor.ts'

test('a student is a minor until the 18th birthday', () => {
  const today = new Date(2026, 11, 25)
  assert.equal(isMinorBirth('2008-12-25', today), false)
  assert.equal(isMinorBirth('2008-12-26', today), true)
  assert.equal(isMinorBirth('', today), false)
  assert.equal(isMinorBirth('1990-01-01', today), false)
})
