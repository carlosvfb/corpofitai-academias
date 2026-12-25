import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fitSize, usableAsIs, LOGO_MAX_PX } from './logo-fit.ts'

test('fitSize shrinks the longer side to the limit and keeps the proportions', () => {
  assert.deepEqual(fitSize(4000, 2000), { width: LOGO_MAX_PX, height: 512 })
  assert.deepEqual(fitSize(1500, 3000), { width: 512, height: LOGO_MAX_PX })
})

test('fitSize never enlarges a small logo', () => {
  assert.deepEqual(fitSize(300, 200), { width: 300, height: 200 })
})

test('fitSize gives zero for an image with no size', () => {
  assert.deepEqual(fitSize(0, 100), { width: 0, height: 0 })
})

test('usableAsIs only for an accepted type, up to 1 MB and the size limit', () => {
  assert.equal(usableAsIs('image/png', 200_000, 512, 512), true)
  assert.equal(usableAsIs('image/png', 3_000_000, 512, 512), false)
  assert.equal(usableAsIs('image/svg+xml', 5_000, 512, 512), false)
  assert.equal(usableAsIs('image/jpeg', 200_000, 4000, 4000), false)
})
