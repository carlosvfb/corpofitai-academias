import test from 'node:test'
import assert from 'node:assert/strict'
import { looksLikePass, shouldSubmit, SAME_CODE_MS } from './qr-scan.ts'

const PASS = 'CFA1.a1.ltq3k0.AbCdEfGhIj.abcdefghijklmnopqrstuv'

test('only the app entry pass is sent to the turnstile', () => {
  assert.equal(looksLikePass(PASS), true)
  assert.equal(looksLikePass(`  ${PASS}\n`), true)
  assert.equal(looksLikePass('https://exemplo.com'), false)
  assert.equal(looksLikePass('7891234567895'), false)
  assert.equal(looksLikePass(''), false)
})

test('the same QR seen again by the camera is not sent twice in a row', () => {
  assert.equal(shouldSubmit(null, PASS, 0), true)
  assert.equal(shouldSubmit({ code: PASS, at: 0 }, PASS, 1000), false)
  assert.equal(shouldSubmit({ code: PASS, at: 0 }, PASS, SAME_CODE_MS + 1), true)
  assert.equal(shouldSubmit({ code: PASS, at: 0 }, PASS.replace('a1', 'b2'), 1000), true)
  assert.equal(shouldSubmit(null, 'qualquer coisa', 0), false)
})
