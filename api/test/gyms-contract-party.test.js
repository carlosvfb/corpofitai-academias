import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStudent, editStudent, addStudent } from '../gyms/students.js';
import { PARTY_MARK, parseContractText, partyLine, renderContract, nextContract, recordAccept, proofFor } from '../gyms/contract.js';
import { contractRoutes } from '../gyms/contract-routes.js';

const ADDRESS = { cep: '70.000-000', street: 'Rua Modelo', number: '200', complement: '', city: 'Brasília', state: 'df' };
const ANA = { name: 'João da Silva Teste', email: 'joao@example.com', cpf: '529.982.247-25', phone: '(61) 90000-0000', ...ADDRESS };

test('the student record keeps the address: CEP, street, number, complement, city and state', () => {
  const v = parseStudent(ANA).value;
  assert.deepEqual([v.cep, v.street, v.number, v.city, v.state], ['70000000', 'Rua Modelo', '200', 'Brasília', 'DF']);
  assert.equal('complement' in v, false);
  assert.equal(parseStudent({ ...ANA, cep: '123' }).code, 'cep');
  assert.equal(parseStudent({ ...ANA, state: 'XX' }).code, 'state');
  const one = addStudent([], v, { id: 's1', now: 1 }).students;
  const edited = editStudent(one, 's1', parseStudent({ ...ANA, number: '210', complement: 'apto 3' }).value, { now: 2 }).student;
  assert.deepEqual([edited.number, edited.complement], ['210', 'apto 3']);
});

test('the CONTRATANTE line is built from the record, with blanks for what is missing', () => {
  assert.equal(partyLine(parseStudent(ANA).value),
    'CONTRATANTE: João da Silva Teste, CPF 529.982.247-25, residente na Rua Modelo, nº 200, Brasília/DF, CEP 70000-000, telefone (61) 90000-0000, e-mail joao@example.com.');
  assert.equal(partyLine({ name: 'Bia', email: 'bia@x.com' }),
    'CONTRATANTE: Bia, CPF ___.___.___-__, residente na ______________________, nº _____, ____________/__, CEP _____-___, telefone ______________, e-mail bia@x.com.');
  assert.match(partyLine({ ...parseStudent(ANA).value, complement: 'apto 3' }), /nº 200, apto 3, Brasília/);
  assert.match(partyLine({ ...parseStudent(ANA).value, guardian: { name: 'Maria' } }), /e-mail joao@example\.com, neste ato representado\(a\) por seu responsável legal Maria\.$/);
});

test('the contract always carries the CONTRATANTE block once: added on top when missing, never removed, never twice', () => {
  const body = 'CLÁUSULA 1ª – DO OBJETO. A academia libera as instalações ao aluno, conforme o plano contratado.';
  assert.equal(parseContractText({ text: body }).value, `${PARTY_MARK}\n\n${body}`);
  assert.equal(parseContractText({ text: `Contrato da Alfa.\n${PARTY_MARK}\n${body}` }).value, `Contrato da Alfa.\n${PARTY_MARK}\n${body}`);
  assert.equal(parseContractText({ text: `${PARTY_MARK} ${PARTY_MARK} ${body}` }).code, 'party-twice');
  const rendered = renderContract(`Contrato da Alfa.\n${PARTY_MARK}\n${body}`, parseStudent(ANA).value);
  assert.equal(rendered.split('\n')[1].startsWith('CONTRATANTE: João da Silva Teste, CPF 529.982.247-25'), true);
  assert.equal(renderContract(body, { name: 'Bia' }).startsWith('CONTRATANTE: Bia,'), true);
});

test('the acceptance keeps the address and the proof shows the text exactly as the student saw it', () => {
  const v1 = nextContract(null, parseContractText({ text: 'CLÁUSULA 1ª – DO OBJETO. A academia libera as instalações ao aluno.' }).value, 1);
  const student = { id: 's1', ...parseStudent(ANA).value };
  const accepts = recordAccept([], { contract: v1, student, at: 5 });
  assert.deepEqual([accepts[0].street, accepts[0].city, accepts[0].cep], ['Rua Modelo', 'Brasília', '70000000']);
  const [proof] = proofFor({ gym: { contract: v1, contractHistory: [v1] }, accepts, studentId: 's1' });
  assert.equal(proof.text.startsWith('CONTRATANTE: João da Silva Teste'), true);
  assert.equal(proof.textMatches, true);
});

const GYM = { id: 'g1', slug: 'alfa', name: 'Alfa', staff: [{ userId: 'gerente', role: 'manager' }], contract: null };
function harness(user) {
  const text = parseContractText({ text: 'CLÁUSULA 1ª – DO OBJETO. A academia libera as instalações ao aluno, conforme o plano.' }).value;
  const contract = nextContract(null, text, 1);
  const state = { db: { gyms: [{ ...GYM, contract, contractHistory: [contract] }], gymStudents: { g1: [{ id: 's1', status: 'ACTIVE', ...parseStudent(ANA).value }] }, gymContractAccepts: {} } };
  const routes = contractRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body || {},
    readSession: () => user,
    isAdmin: () => false, audit: () => {}, db: () => state.db, saveDb: () => {}, now: () => 50
  });
  const call = async (key, url, body) => { const res = {}; await routes[key]({ url, body, headers: {} }, res); return res; };
  return { state, call };
}

test('the app gets the contract with the student data filled in, and can open it again any time', async () => {
  const h = harness({ id: 'u1', email: 'joao@example.com' });
  const pending = await h.call('GET /api/academia/meu-contrato', '/x?gym=alfa');
  assert.equal(pending.body.text.startsWith('CONTRATANTE: João da Silva Teste, CPF 529.982.247-25'), true);
  await h.call('POST /api/academia/meu-contrato/aceitar', '/x?gym=alfa', { version: 1, health: true });
  const view = await h.call('GET /api/academia/meu-contrato/ver', '/x?gym=alfa');
  assert.equal(view.code, 200);
  assert.equal(view.body.text.startsWith('CONTRATANTE: João da Silva Teste'), true);
  assert.deepEqual([view.body.version, view.body.acceptedVersion, view.body.acceptedAt], [1, 1, 50]);
  const none = await harness({ id: 'u2', email: 'outro@x.com' }).call('GET /api/academia/meu-contrato/ver', '/x?gym=alfa');
  assert.equal(none.code, 403);
});
