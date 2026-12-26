import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describeEvent, originOf } from './contract-events.ts'

test('each event of the contract reads as a plain sentence', () => {
  assert.equal(describeEvent({ type: 'published', at: 1, version: 2, actor: { kind: 'staff', name: 'Carla' } }), 'Contrato versão 2 publicado pela academia por Carla (equipe)')
  assert.equal(describeEvent({ type: 'accepted', at: 2, version: 2, actor: { kind: 'student', name: 'Ana' } }), '"Li e concordo" no contrato versão 2, pelo aluno (Ana)')
  assert.equal(describeEvent({ type: 'student-data', at: 3, actor: { kind: 'staff', name: 'Rec' }, detail: 'mudou: CPF, e-mail' }), 'Cadastro do aluno alterado por Rec (equipe) (CPF, e-mail)')
  assert.equal(originOf({ type: 'shown', at: 4, ip: '1.2.3.4', app: '1.0', userAgent: 'Android' }), 'IP 1.2.3.4 · app 1.0 · Android')
})
