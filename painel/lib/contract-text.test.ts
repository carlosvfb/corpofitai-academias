import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contractParagraphs } from './contract-text.ts'

test('paragraphs split on blank lines, and **text** is highlighted', () => {
  const out = contractParagraphs('Cláusula 1. Uso livre.\n\nCláusula 2. **Multa de 10%** no cancelamento.')
  assert.equal(out.length, 2)
  assert.deepEqual(out[1], [{ text: 'Cláusula 2. ', strong: false }, { text: 'Multa de 10%', strong: true }, { text: ' no cancelamento.', strong: false }])
})

test('an unpaired ** stays as plain text, and empty text gives nothing', () => {
  assert.deepEqual(contractParagraphs('Taxa de **10%'), [[{ text: 'Taxa de **10%', strong: false }]])
  assert.deepEqual(contractParagraphs(''), [])
})
