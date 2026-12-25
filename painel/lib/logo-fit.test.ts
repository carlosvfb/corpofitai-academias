import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fitSize, analyseLogo, LOGO_MAX_PX } from './logo-fit.ts'

// A w×h image filled with `fill`, with a rectangle of `ink` from (x0,y0) to (x1,y1) inclusive.
function image(w: number, h: number, fill: number[], ink: number[], [x0, y0, x1, y1]: number[]) {
  const d = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = x >= x0 && x <= x1 && y >= y0 && y <= y1 ? ink : fill
    d.set(c, (y * w + x) * 4)
  }
  return d
}

test('fitSize shrinks the longer side to the limit and keeps the proportions', () => {
  assert.deepEqual(fitSize(4000, 2000), { width: LOGO_MAX_PX, height: 512 })
  assert.deepEqual(fitSize(1500, 3000), { width: 512, height: LOGO_MAX_PX })
  assert.deepEqual(fitSize(300, 200), { width: 300, height: 200 })
  assert.deepEqual(fitSize(0, 100), { width: 0, height: 0 })
})

test('a see-through logo is trimmed to its drawing', () => {
  const s = analyseLogo(image(20, 10, [0, 0, 0, 0], [200, 0, 0, 255], [5, 2, 14, 7]), 20, 10)
  assert.equal(s.kind, 'transparent')
  assert.deepEqual(s.box, { x: 5, y: 2, width: 10, height: 6 })
  assert.equal(s.light, false)
})

test('a logo on a plain colour is trimmed and keeps that colour as its background', () => {
  const s = analyseLogo(image(20, 20, [17, 24, 39, 255], [250, 200, 0, 255], [4, 6, 15, 13]), 20, 20)
  assert.equal(s.kind, 'solid')
  assert.deepEqual(s.bg, [17, 24, 39])
  assert.deepEqual(s.box, { x: 4, y: 6, width: 12, height: 8 })
})

test('a white see-through logo is marked light, so it does not vanish on white', () => {
  const s = analyseLogo(image(10, 10, [0, 0, 0, 0], [255, 255, 255, 255], [2, 2, 7, 7]), 10, 10)
  assert.equal(s.light, true)
})

test('a picture that reaches its edges is left whole', () => {
  const d = image(10, 10, [10, 10, 10, 255], [0, 0, 0, 0], [-1, -1, -1, -1])
  d.set([250, 0, 0, 255], (9 * 10 + 9) * 4)
  const s = analyseLogo(d, 10, 10)
  assert.equal(s.kind, 'busy')
  assert.deepEqual(s.box, { x: 0, y: 0, width: 10, height: 10 })
})
