import test from 'node:test'
import assert from 'node:assert/strict'
import { inkFor, brandOr } from './color.ts'

test('dark ink on light brands, white on dark ones', () => {
  assert.equal(inkFor('#d4ff3a'), '#10140a')
  assert.equal(inkFor('#ffffff'), '#10140a')
  assert.equal(inkFor('#1a237e'), '#ffffff')
  assert.equal(inkFor('#000000'), '#ffffff')
})

test('a broken color falls back', () => {
  assert.equal(inkFor('red'), '#10140a')
  assert.equal(brandOr('nope', '#d4ff3a'), '#d4ff3a')
  assert.equal(brandOr('#123456', '#d4ff3a'), '#123456')
})
