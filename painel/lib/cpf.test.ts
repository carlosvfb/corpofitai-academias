import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isValidCpf, formatCpf, cpfDigits } from './cpf.ts'

test('the panel checks a CPF the same way the API does', () => {
  assert.equal(isValidCpf('529.982.247-25'), true)
  assert.equal(isValidCpf('529.982.247-24'), false)
  assert.equal(isValidCpf('000.000.000-00'), false)
})

test('the CPF is masked as it is typed', () => {
  assert.equal(formatCpf('5299'), '529.9')
  assert.equal(formatCpf('52998224725'), '529.982.247-25')
  assert.equal(formatCpf('529.982.247-2599'), '529.982.247-25')
  assert.equal(cpfDigits('529.982'), '529982')
})
