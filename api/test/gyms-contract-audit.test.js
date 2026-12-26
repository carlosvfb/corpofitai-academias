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

// A long valid chain without copying the whole list on every step (recordEvent only needs the last event).
function longChain(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const step = recordEvent(out.length ? [out[out.length - 1]] : [], { type: 'shown', studentId: 's' + i, at: i, version: 1 });
    out.push(step[step.length - 1]);
  }
  return out;
}

test('events keep their order, the student only sees their own and the gym-wide ones, and the log is bounded', () => {
  let list = recordEvent([], { type: 'published', at: 1, version: 1 });
  list = recordEvent(list, { type: 'shown', studentId: 's1', at: 2, version: 1, ip: '1.2.3.4' });
  list = recordEvent(list, { type: 'shown', studentId: 's2', at: 3, version: 1 });
  assert.deepEqual(eventsFor(list, 's1').map(e => e.type), ['published', 'shown']);
  assert.equal(hasEvent(list, { type: 'shown', studentId: 's1', version: 1 }), true);
  assert.equal(hasEvent(list, { type: 'shown', studentId: 's1', version: 2 }), false);
  assert.equal(recordEvent(list, { type: 'nonsense', at: 4 }), list);
  const big = recordEvent(longChain(EVENTS_MAX + 4), { type: 'shown', studentId: 'last', at: 1e9, version: 1 });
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
  assert.equal(proof.body.chain.ok, true);
  assert.equal(proof.body.chain.checked, 5);
  assert.match(proof.body.events[2].hash, /^[0-9a-f]{64}$/);
});

test('a record change says which identity fields changed, never their values', () => {
  assert.equal(changedFields({ name: 'Ana', email: 'a@x.com' }, { name: 'Ana', email: 'b@x.com', cpf: '52998224725' }), 'e-mail, CPF');
  assert.equal(changedFields({ name: 'Ana' }, { name: 'Ana' }), '');
});

/* ---------- corrente de hashes (à prova de adulteração) ---------- */
import { verifyChain } from '../gyms/contract-events.js';

test('each event carries the hash of the one before, so the chain proves nothing was changed or removed', () => {
  let list = recordEvent([], { type: 'published', at: 1, version: 1 });
  list = recordEvent(list, { type: 'shown', studentId: 's1', at: 2, version: 1 });
  list = recordEvent(list, { type: 'accepted', studentId: 's1', at: 3, version: 1, ip: '1.2.3.4' });
  assert.equal(list[0].prev, '0'.repeat(64));
  assert.equal(list[1].prev, list[0].hash);
  assert.match(list[2].hash, /^[0-9a-f]{64}$/);
  assert.deepEqual(verifyChain(list), { ok: true, checked: 3, legacy: 0, head: list[2].hash });

  const edited = list.map((e, i) => (i === 1 ? { ...e, at: 99 } : e));
  assert.deepEqual([verifyChain(edited).ok, verifyChain(edited).brokenAt], [false, 1]);
  const removed = [list[0], list[2]];
  assert.deepEqual([verifyChain(removed).ok, verifyChain(removed).brokenAt], [false, 1]);
});

test('events written before the chain existed are counted apart, and the chain starts after them', () => {
  const legacy = [{ type: 'accepted', at: 1, studentId: 's1', version: 1 }];
  const list = recordEvent(legacy, { type: 'proof-viewed', studentId: 's1', at: 2 });
  assert.equal(list[1].prev, '0'.repeat(64));
  assert.deepEqual(verifyChain(list), { ok: true, checked: 1, legacy: 1, head: list[1].hash });
});

test('when the log is trimmed to its limit, the oldest kept event still anchors the rest', () => {
  const big = recordEvent(longChain(EVENTS_MAX + 2), { type: 'shown', studentId: 'last', at: 1e9, version: 1 });
  const check = verifyChain(big);
  assert.equal(check.ok, true);
  assert.equal(check.checked, EVENTS_MAX);
});
