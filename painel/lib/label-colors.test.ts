import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contrastRatio, labelColors, LABEL_MIN_CONTRAST } from './label-colors.ts'

test('contrast ratio follows WCAG: black on white is 21, a colour on itself is 1', () => {
  assert.equal(Math.round(contrastRatio('#000000', '#ffffff')), 21)
  assert.equal(contrastRatio('#3366cc', '#3366cc'), 1)
  assert.equal(LABEL_MIN_CONTRAST, 4.5)
})

test('the label background is the gym colour; the number takes the accent only when it reads from afar', () => {
  // Dark blue with a yellow accent: the accent reads well, so the number is yellow.
  assert.deepEqual(labelColors('#0b2a5b', '#ffd400'), { bg: '#0b2a5b', number: '#ffd400', text: '#ffffff' })
  // Lime with a green accent: too close, so the number falls back to the dark ink.
  assert.deepEqual(labelColors('#d4ff3a', '#3ddc84'), { bg: '#d4ff3a', number: '#10140a', text: '#10140a' })
  // No colours set: black label, white writing.
  assert.deepEqual(labelColors(undefined, undefined), { bg: '#111111', number: '#ffffff', text: '#ffffff' })
})

test('every pick passes the minimum contrast against the background', () => {
  for (const [p, a] of [['#ffffff', '#ffff00'], ['#0ea5e9', '#f59e0b'], ['#ff0000', '#00ff00'], ['#222222', '#333333']]) {
    const c = labelColors(p, a)
    assert.ok(contrastRatio(c.number, c.bg) >= LABEL_MIN_CONTRAST, `${p}/${a} number`)
    assert.ok(contrastRatio(c.text, c.bg) >= LABEL_MIN_CONTRAST, `${p}/${a} text`)
  }
})
