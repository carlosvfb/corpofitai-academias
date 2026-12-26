import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gymDocPathFor, isGymDocPathFor, gymDocUrlFor, gymDocFileOf, MAX_GYM_DOC_BYTES } from './gym-docs.ts'

const G = 'g_0123456789abcdef'

test('a gym document goes in the gym folder, PDF or picture only, same rules as the API', () => {
  assert.equal(gymDocPathFor(G, 'application/pdf', 'k1a2'), `contratos/${G}/academia/contrato-k1a2.pdf`)
  assert.equal(gymDocPathFor(G, 'image/png', 'k1a2'), `contratos/${G}/academia/contrato-k1a2.png`)
  assert.equal(gymDocPathFor(G, 'text/html', 'k1a2'), null)
  assert.equal(gymDocPathFor(G, 'application/pdf', 'K!'), null)
  assert.equal(isGymDocPathFor(G, `contratos/${G}/academia/contrato-k1a2.pdf`), true)
  assert.equal(isGymDocPathFor(G, `contratos/g_other/academia/contrato-k1a2.pdf`), false)
  assert.equal(isGymDocPathFor(G, `contratos/${G}/a_1-k1a2.pdf`), false, 'a student contract is not a gym document')
  assert.equal(isGymDocPathFor(G, `contratos/${G}/academia/../x.pdf`), false)
  assert.equal(MAX_GYM_DOC_BYTES, 20 * 1024 * 1024)
})

test('the panel address opens the file, and the file name comes back from it', () => {
  const path = `contratos/${G}/academia/contrato-k1a2.pdf`
  assert.equal(gymDocUrlFor(G, path), `/api/academia-documento/${G}/contrato-k1a2.pdf`)
  assert.equal(gymDocFileOf(G, 'contrato-k1a2.pdf'), path)
  assert.equal(gymDocFileOf(G, '..%2Fx.pdf'), null)
})
