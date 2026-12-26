import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contractParagraphs, partyLine, renderContract, splitAroundParty, joinAroundParty, PARTY_MARK } from './contract-text.ts'

test('paragraphs split on blank lines, and **text** is highlighted', () => {
  const out = contractParagraphs('Cláusula 1. Uso livre.\n\nCláusula 2. **Multa de 10%** no cancelamento.')
  assert.equal(out.length, 2)
  assert.deepEqual(out[1], [{ text: 'Cláusula 2. ', strong: false }, { text: 'Multa de 10%', strong: true }, { text: ' no cancelamento.', strong: false }])
})

test('an unpaired ** stays as plain text, and empty text gives nothing', () => {
  assert.deepEqual(contractParagraphs('Taxa de **10%'), [[{ text: 'Taxa de **10%', strong: false }]])
  assert.deepEqual(contractParagraphs(''), [])
})

test('the CONTRATANTE line matches the API word for word', () => {
  assert.equal(partyLine({ name: 'João da Silva Teste', email: 'joao@example.com', cpf: '52998224725', phone: '(61) 90000-0000', cep: '70000000', street: 'Rua Modelo', number: '200', city: 'Brasília', state: 'DF' }),
    'CONTRATANTE: João da Silva Teste, CPF 529.982.247-25, residente na Rua Modelo, nº 200, Brasília/DF, CEP 70000-000, telefone (61) 90000-0000, e-mail joao@example.com.')
  assert.equal(partyLine({ name: 'Bia', email: 'bia@x.com' }),
    'CONTRATANTE: Bia, CPF ___.___.___-__, residente na ______________________, nº _____, ____________/__, CEP _____-___, telefone ______________, e-mail bia@x.com.')
})

test('the editor writes around the block and can never drop it', () => {
  assert.deepEqual(splitAroundParty(`Título\n\n${PARTY_MARK}\n\nCláusulas`), { before: 'Título', after: 'Cláusulas' })
  assert.deepEqual(splitAroundParty('Só cláusulas'), { before: '', after: 'Só cláusulas' })
  assert.equal(joinAroundParty('', 'Cláusulas'), `${PARTY_MARK}\n\nCláusulas`)
  assert.equal(joinAroundParty('  ', ''), '')
  assert.equal(renderContract(`T\n${PARTY_MARK}\nC`, { name: 'Ana' }).split('\n')[1].startsWith('CONTRATANTE: Ana,'), true)
})
