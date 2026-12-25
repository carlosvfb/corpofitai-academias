import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodePng, encodePng, resize, placeLogo } from './icon-png.mjs'

const solid = (w, h, rgba) => ({ width: w, height: h, data: Buffer.from(Array.from({ length: w * h }, () => rgba).flat()) })

test('a PNG written here reads back the same pixels', () => {
  const img = solid(3, 2, [10, 20, 30, 255])
  img.data.set([200, 100, 50, 128], 4)
  const back = decodePng(encodePng(img))
  assert.equal(back.width, 3)
  assert.equal(back.height, 2)
  assert.deepEqual([...back.data], [...img.data])
})

test('resize averages areas and keeps a solid colour solid', () => {
  const r = resize(solid(8, 8, [40, 80, 120, 255]), 3, 3)
  assert.deepEqual([...r.data.subarray(0, 4)], [40, 80, 120, 255])
})

test('resize does not darken the edge of a see-through logo', () => {
  const img = solid(2, 1, [0, 0, 0, 0])
  img.data.set([255, 255, 255, 255], 0)
  const r = resize(img, 1, 1)
  assert.deepEqual([...r.data], [255, 255, 255, 128])
})

test('placeLogo centres the logo on a transparent square with its margin', () => {
  const png = placeLogo(solid(10, 10, [255, 0, 0, 255]), { side: 108, canvasDp: 108, w: 54, h: 54 })
  const out = decodePng(png)
  assert.equal(out.width, 108)
  const at = (x, y) => [...out.data.subarray((y * 108 + x) * 4, (y * 108 + x) * 4 + 4)]
  assert.deepEqual(at(0, 0), [0, 0, 0, 0])
  assert.deepEqual(at(54, 54), [255, 0, 0, 255])
  assert.deepEqual(at(26, 54), [0, 0, 0, 0])
  assert.deepEqual(at(27, 54), [255, 0, 0, 255])
})

test('decodePng refuses what is not an 8-bit PNG', () => {
  assert.equal(decodePng(Buffer.from([0xff, 0xd8, 0xff])), null)
})
