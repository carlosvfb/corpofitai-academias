import { test } from 'node:test'
import assert from 'node:assert/strict'
import { firstAccessProblem, firstAccessError } from './first-access.ts'

const ok = { name: 'Bia', email: 'bia@x.com', password: 'treino forte 2026', confirm: 'treino forte 2026' }

test('the form is checked before it is sent', () => {
  assert.equal(firstAccessProblem(ok), '')
  assert.match(firstAccessProblem({ ...ok, name: ' ' }), /nome/)
  assert.match(firstAccessProblem({ ...ok, email: 'bia' }), /e-mail/)
  assert.match(firstAccessProblem({ ...ok, password: 'curta', confirm: 'curta' }), /10 caracteres/)
  assert.match(firstAccessProblem({ ...ok, confirm: 'outra senha aqui' }), /não são iguais/)
})

test('every refusal of the API has a message in Portuguese', () => {
  assert.match(firstAccessError(403, 'not-invited'), /não foi convidado/)
  assert.match(firstAccessError(409, 'email-taken'), /Já existe uma conta/)
  assert.match(firstAccessError(429, undefined), /Muitas tentativas/)
  assert.match(firstAccessError(500, 'qualquer'), /Não foi possível/)
})
