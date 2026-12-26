import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signedPathFor, isSignedPathFor, signedUrlFor } from './signed-contract.ts'

test('a signed contract goes in the gym folder, named for the student, PDF or photo only', () => {
  assert.equal(signedPathFor('g1', 'a_1', 'application/pdf', 'k3x9'), 'contratos/g1/a_1-k3x9.pdf')
  assert.equal(signedPathFor('g1', 'a_1', 'image/jpeg', 'k3x9'), 'contratos/g1/a_1-k3x9.jpg')
  assert.equal(signedPathFor('g1', 'a_1', 'text/html', 'k3x9'), null)
  assert.equal(signedPathFor('g1', '../x', 'application/pdf', 'k3x9'), null)
  assert.equal(isSignedPathFor('g1', 'contratos/g2/a_1-k3x9.pdf'), false)
  assert.equal(signedUrlFor('g1', 'contratos/g1/a_1-k3x9.pdf'), '/api/contrato-assinado/g1/a_1-k3x9.pdf')
})
