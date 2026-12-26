import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCpf, isValidCpf, formatCpf, parseStudent, addStudent, editStudent } from '../gyms/students.js';
import { recordEvent, eventsFor, hasEvent, changedFields, EVENTS_MAX } from '../gyms/contract-events.js';
import { recordAccept, nextContract } from '../gyms/contract.js';
import { contractRoutes } from '../gyms/contract-routes.js';

/* ---------- CPF ---------- */

test('a CPF is 11 digits with the right check digits, typed with or without dots', () => {
  assert.equal(normalizeCpf('529.982.247-25'), '52998224725');
  assert.equal(isValidCpf('529.982.247-25'), true);
  assert.equal(isValidCpf('529.982.247-24'), false);
  assert.equal(isValidCpf('111.111.111-11'), false);
  assert.equal(isValidCpf('123'), false);
  assert.equal(formatCpf('52998224725'), '529.982.247-25');
});

test('the student record takes a valid CPF, refuses a wrong one, and one CPF is one active student', () => {
  assert.equal(parseStudent({ name: 'Ana', email: 'ana@x.com', cpf: '529.982.247-25' }).value.cpf, '52998224725');
  assert.equal(parseStudent({ name: 'Ana', email: 'ana@x.com', cpf: '123.456.789-00' }).code, 'cpf');
  assert.equal('cpf' in parseStudent({ name: 'Ana', email: 'ana@x.com' }).value, false);
  const one = addStudent([], parseStudent({ name: 'Ana', email: 'ana@x.com', cpf: '52998224725' }).value, { id: 's1', now: 1 }).students;
  assert.throws(() => addStudent(one, parseStudent({ name: 'Bia', email: 'bia@x.com', cpf: '529.982.247-25' }).value, { id: 's2', now: 2 }), e => e.code === 'cpf-taken');
  const two = addStudent(one, parseStudent({ name: 'Bia', email: 'bia@x.com' }).value, { id: 's2', now: 2 }).students;
  assert.throws(() => editStudent(two, 's2', parseStudent({ name: 'Bia', email: 'bia@x.com', cpf: '52998224725' }).value, { now: 3 }), e => e.code === 'cpf-taken');
  assert.equal(editStudent(two, 's1', parseStudent({ name: 'Ana', email: 'ana@x.com' }).value, { now: 3 }).student.cpf, undefined);
});

test('the acceptance keeps who the student was at that moment: name, CPF, e-mail and phone', () => {
  const v1 = nextContract(null, 'Contrato de prestação de serviços da Academia Alfa, com todas as regras.', 1);
  const [row] = recordAccept([], { contract: v1, student: { id: 's1', name: 'Ana', email: 'ana@x.com', cpf: '52998224725', phone: '11 99999-0000' }, at: 5 });
  assert.deepEqual([row.name, row.cpf, row.email, row.phone], ['Ana', '52998224725', 'ana@x.com', '11 99999-0000']);
});

/* ---------- histórico de eventos ---------- */

test('events keep their order, the student only sees their own and the gym-wide ones, and the log is bounded', () => {
  let list = recordEvent([], { type: 'published', at: 1, version: 1 });
  list = recordEvent(list, { type: 'shown', studentId: 's1', at: 2, version: 1, ip: '1.2.3.4' });
  list = recordEvent(list, { type: 'shown', studentId: 's2', at: 3, version: 1 });
  assert.deepEqual(eventsFor(list, 's1').map(e => e.type), ['published', 'shown']);
  assert.equal(hasEvent(list, { type: 'shown', studentId: 's1', version: 1 }), true);
  assert.equal(hasEvent(list, { type: 'shown', studentId: 's1', version: 2 }), false);
  assert.equal(recordEvent(list, { type: 'nonsense', at: 4 }), list);
  let big = [];
  for (let i = 0; i < EVENTS_MAX + 5; i++) big = recordEvent(big, { type: 'shown', studentId: 's' + i, at: i, version: 1 });
  assert.equal(big.length, EVENTS_MAX);
});

const TEXT = 'Contrato de prestação de serviços da Academia Alfa. O aluno declara estar apto a treinar.';
const GYM = { id: 'g1', slug: 'alfa', name: 'Alfa', staff: [{ userId: 'gerente', role: 'manager' }] };
function harness(user) {
  const state = { db: { gyms: [GYM], gymStudents: { g1: [{ id: 's1', name: 'Ana', email: 'ana@x.com', cpf: '52998224725', status: 'ACTIVE' }] }, gymContractAccepts: {} } };
  let clock = 100;
  const routes = contractRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body || {},
    readSession: () => user(),
    isAdmin: () => false,
    audit: () => {},
    db: () => state.db,
    saveDb: () => {},
    now: () => clock++
  });
  const call = async (key, url, body, headers = {}) => { const res = {}; await routes[key]({ url, body, headers }, res); return res; };
  return { state, call };
}

test('the proof shows the whole story: version published, contract opened in the app, accepted, proof printed', async () => {
  let who = { id: 'gerente' };
  const h = harness(() => who);
  await h.call('POST /api/academia/contrato', '/x?gym=alfa', { text: TEXT });
  who = { id: 'u-ana', email: 'ana@x.com' };
  const ua = { 'user-agent': 'Android', 'x-real-ip': '200.1.2.3' };
  await h.call('GET /api/academia/meu-contrato', '/x?gym=alfa', null, ua);
  await h.call('GET /api/academia/meu-contrato', '/x?gym=alfa', null, ua);
  await h.call('POST /api/academia/meu-contrato/aceitar', '/x?gym=alfa', { version: 1, health: true, app: '1.0' }, ua);
  who = { id: 'gerente' };
  const proof = await h.call('GET /api/academia/contrato/comprovante', '/x?gym=alfa&aluno=s1');
  assert.equal(proof.code, 200);
  assert.equal(proof.body.student.cpf, '52998224725');
  assert.equal(proof.body.accepts[0].cpf, '52998224725');
  const types = proof.body.events.map(e => e.type);
  assert.deepEqual(types, ['published', 'shown', 'accepted', 'health', 'proof-viewed']);
  const shown = proof.body.events.find(e => e.type === 'shown');
  assert.deepEqual([shown.ip, shown.userAgent, shown.version], ['200.1.2.3', 'Android', 1]);
  assert.ok(proof.body.events.every((e, i, all) => i === 0 || e.at >= all[i - 1].at));
});

test('a record change says which identity fields changed, never their values', () => {
  assert.equal(changedFields({ name: 'Ana', email: 'a@x.com' }, { name: 'Ana', email: 'b@x.com', cpf: '52998224725' }), 'e-mail, CPF');
  assert.equal(changedFields({ name: 'Ana' }, { name: 'Ana' }), '');
});
