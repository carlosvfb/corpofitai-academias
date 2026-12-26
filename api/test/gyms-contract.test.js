import test from 'node:test';
import assert from 'node:assert/strict';
import { parseContractText, nextContract, withHistory, hasAccepted, recordAccept, sha256 } from '../gyms/contract.js';
import { contractRoutes } from '../gyms/contract-routes.js';

const TEXT = 'Contrato de prestação de serviços da Academia Alfa. O aluno declara estar apto a treinar.';
const GYM = { id: 'g1', slug: 'alfa', name: 'Alfa', staff: [{ userId: 'gerente', role: 'manager' }, { userId: 'rec', role: 'reception' }] };
const STUDENTS = { g1: [{ id: 's1', name: 'Ana', email: 'ana@x.com', status: 'ACTIVE' }, { id: 's2', name: 'Bia', email: 'bia@x.com', status: 'CANCELLED' }] };

test('a contract is 50 to 40,000 letters, and an empty text removes it', () => {
  assert.equal(parseContractText({ text: 'curto' }).code, 'short');
  assert.equal(parseContractText({ text: 'x'.repeat(40001) }).code, 'long');
  assert.equal(parseContractText({ text: '   ' }).value, '');
  assert.equal(nextContract({ version: 2, text: TEXT }, '', 5), null);
});

test('a new text raises the version, the same text keeps it, and history keeps each version once', () => {
  const v1 = nextContract(null, TEXT, 1);
  assert.equal(v1.version, 1);
  assert.equal(v1.sha256, sha256(TEXT));
  assert.equal(nextContract(v1, TEXT, 2), v1);
  const v2 = nextContract(v1, TEXT + ' Novo.', 3);
  assert.equal(v2.version, 2);
  const h = withHistory(withHistory([], v1), v2);
  assert.deepEqual(h.map(x => x.version), [1, 2]);
  assert.equal(withHistory(h, v2).length, 2);
});

test('a student accepts each version once, and a new version asks again', () => {
  const v1 = nextContract(null, TEXT, 1);
  const student = { id: 's1', email: 'ana@x.com' };
  const once = recordAccept([], { contract: v1, student, at: 10 });
  assert.equal(recordAccept(once, { contract: v1, student, at: 11 }), once);
  assert.equal(hasAccepted(v1, once, 's1'), true);
  assert.equal(once[0].sha256, v1.sha256);
  assert.equal('text' in once[0], false);
  const v2 = nextContract(v1, TEXT + ' Novo.', 2);
  assert.equal(hasAccepted(v2, once, 's1'), false);
  assert.equal(hasAccepted(null, [], 's1'), true);
});

function harness(user, gym = GYM) {
  const state = { db: { gyms: [gym], gymStudents: STUDENTS, gymContractAccepts: {} }, saves: 0 };
  const routes = contractRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body || {},
    readSession: () => user,
    isAdmin: () => false,
    audit: () => {},
    db: () => state.db,
    saveDb: () => { state.saves++; },
    now: () => 99
  });
  const call = async (key, url, body) => { const res = {}; await routes[key]({ url, body }, res); return res; };
  return { state, call };
}

test('the manager writes the contract; reception reads it but cannot change it', async () => {
  const rec = harness({ id: 'rec' });
  assert.equal((await rec.call('POST /api/academia/contrato', '/x?gym=alfa', { text: TEXT })).code, 403);
  const h = harness({ id: 'gerente' });
  const saved = await h.call('POST /api/academia/contrato', '/x?gym=alfa', { text: TEXT });
  assert.equal(saved.code, 200);
  assert.equal(h.state.db.gyms[0].contract.version, 1);
  assert.equal(h.state.db.gyms[0].contractHistory.length, 1);
  const read = await h.call('GET /api/academia/contrato', '/x?gym=alfa');
  assert.equal(read.body.contract.version, 1);
  assert.deepEqual(read.body.students.map(s => s.id), ['s1']);
  assert.equal(read.body.students[0].version, 0);
});

test('the student sees the contract, accepts it, and is not asked again', async () => {
  const gym = { ...GYM, contract: nextContract(null, TEXT, 1) };
  const h = harness({ id: 'u1', email: 'ANA@x.com' }, gym);
  const first = await h.call('GET /api/academia/meu-contrato', '/x?gym=alfa');
  assert.equal(first.body.pending, true);
  assert.ok(first.body.text.startsWith('CONTRATANTE: Ana,') && first.body.text.endsWith(TEXT));
  assert.equal((await h.call('POST /api/academia/meu-contrato/aceitar', '/x?gym=alfa', { version: 7 })).body.code, 'stale');
  const ok = await h.call('POST /api/academia/meu-contrato/aceitar', '/x?gym=alfa', { version: 1, health: true });
  assert.equal(ok.code, 200);
  assert.equal(h.state.db.gymContractAccepts.g1[0].studentId, 's1');
  assert.equal((await h.call('GET /api/academia/meu-contrato', '/x?gym=alfa')).body.pending, false);
});

test('a professor or a cancelled student has nothing to accept, and with no contract only the health choice is asked', async () => {
  const gym = { ...GYM, contract: nextContract(null, TEXT, 1) };
  assert.equal((await harness({ id: 'p', email: 'prof@x.com' }, gym).call('GET /api/academia/meu-contrato', '/x?gym=alfa')).body.pending, false);
  assert.equal((await harness({ id: 'b', email: 'bia@x.com' }, gym).call('GET /api/academia/meu-contrato', '/x?gym=alfa')).body.pending, false);
  const noContract = (await harness({ id: 'u1', email: 'ana@x.com' }).call('GET /api/academia/meu-contrato', '/x?gym=alfa')).body;
  assert.deepEqual([noContract.pending, noContract.needsContract, noContract.needsHealth, 'text' in noContract], [true, false, true, false]);
  const prof = await harness({ id: 'p', email: 'prof@x.com' }, gym).call('POST /api/academia/meu-contrato/aceitar', '/x?gym=alfa', { version: 1 });
  assert.equal(prof.code, 403);
});

import { cleanOrigin, proofFor } from '../gyms/contract.js';

test('an acceptance keeps where it came from, cleaned', () => {
  assert.deepEqual(cleanOrigin({ ip: '::ffff:200.1.2.3', userAgent: 'Mozilla/5.0\n(Android)', app: 'v1.4 android' }),
    { ip: '200.1.2.3', userAgent: 'Mozilla/5.0 (Android)', app: 'v1.4 android' });
  assert.equal(cleanOrigin({ ip: '<script>' }).ip, '');
  assert.equal(cleanOrigin({ userAgent: 'x'.repeat(500) }).userAgent.length, 300);
});

test('the proof shows each acceptance with the exact text of the version accepted', () => {
  const v1 = nextContract(null, TEXT, 1);
  const v2 = nextContract(v1, TEXT + ' Novo.', 2);
  const gym = { ...GYM, contract: v2, contractHistory: withHistory(withHistory([], v1), v2) };
  const student = { id: 's1', email: 'ana@x.com', name: 'Ana' };
  let acc = recordAccept([], { contract: v1, student, at: 10, origin: { ip: '1.2.3.4' } });
  acc = recordAccept(acc, { contract: v2, student, at: 20 });
  const proof = proofFor({ gym, accepts: acc, studentId: 's1' });
  assert.deepEqual(proof.map(p => [p.version, p.template, p.textMatches, p.ip]), [[1, TEXT, true, '1.2.3.4'], [2, TEXT + ' Novo.', true, '']]);
});

test('accepting through the app records IP, phone and app version, and staff get the proof', async () => {
  const gym = { ...GYM, contract: nextContract(null, TEXT, 1) };
  gym.contractHistory = withHistory([], gym.contract);
  const h = harness({ id: 'u1', email: 'ana@x.com' }, gym);
  const res = {};
  await (contractRoutes({
    json: (r, code, obj) => { r.code = code; r.body = obj; }, readBody: async req => req.body, readSession: () => ({ id: 'u1', email: 'ana@x.com' }),
    isAdmin: () => false, audit: () => {}, db: () => h.state.db, saveDb: () => {}, now: () => 50
  }))['POST /api/academia/meu-contrato/aceitar']({ url: '/x?gym=alfa', body: { version: 1, health: true, app: 'v1.4 android' }, headers: { 'x-forwarded-for': '200.9.8.7, 10.0.0.1', 'user-agent': 'Mozilla/5.0 (Android 14)' } }, res);
  assert.equal(res.code, 200);
  const a = h.state.db.gymContractAccepts.g1[0];
  assert.deepEqual([a.ip, a.userAgent, a.app, a.name], ['200.9.8.7', 'Mozilla/5.0 (Android 14)', 'v1.4 android', 'Ana']);
  const staff = harness({ id: 'rec' }, gym);
  staff.state.db.gymContractAccepts = h.state.db.gymContractAccepts;
  const proof = await staff.call('GET /api/academia/contrato/comprovante', '/x?gym=alfa&aluno=s1');
  assert.equal(proof.code, 200);
  assert.ok(proof.body.accepts[0].text.startsWith('CONTRATANTE: Ana,') && proof.body.accepts[0].text.endsWith(TEXT));
  assert.equal(proof.body.accepts[0].ip, '200.9.8.7');
  const student = await harness({ id: 'u1', email: 'ana@x.com' }, gym).call('GET /api/academia/contrato/comprovante', '/x?gym=alfa&aluno=s1');
  assert.equal(student.code, 403);
});

import { parseGuardian, lastConsent } from '../gyms/contract.js';
import { ageOn, isMinor, parseMinorInfo, parseStudent } from '../gyms/students.js';

const DAY = Date.UTC(2026, 11, 25);

test('age counts full years, and a student without a birth date counts as an adult', () => {
  assert.equal(ageOn('2008-12-25', DAY), 18);
  assert.equal(ageOn('2008-12-26', DAY), 17);
  assert.equal(ageOn('2026-02-30', DAY), null);
  assert.equal(isMinor({ birthDate: '2012-05-01' }, DAY), true);
  assert.equal(isMinor({}, DAY), false);
});

test('a minor cannot be registered without a guardian, an adult needs none', () => {
  assert.equal(parseMinorInfo({ birthDate: '2012-05-01' }, { now: DAY }).code, 'guardian');
  assert.equal(parseMinorInfo({ birthDate: '2012-05-01', guardianName: 'Maria', guardianEmail: 'x' }, { now: DAY }).code, 'guardian');
  assert.equal(parseMinorInfo({ birthDate: '1990-13-01' }, { now: DAY }).code, 'birthDate');
  const kid = parseStudent({ name: 'Leo', email: 'leo@x.com', birthDate: '2012-05-01', guardianName: 'Maria Souza', guardianEmail: 'MARIA@x.com' }, { now: DAY });
  assert.deepEqual(kid.value.guardian, { name: 'Maria Souza', email: 'maria@x.com' });
  const adult = parseStudent({ name: 'Ana', email: 'ana@x.com', birthDate: '1990-01-01', guardianName: 'ignorado' }, { now: DAY });
  assert.equal('guardian' in adult.value, false);
});

test('the guardian writes a name, says who they are and confirms', () => {
  assert.equal(parseGuardian({ name: 'Maria', relation: 'mae' }).ok, false);
  assert.equal(parseGuardian({ name: 'Maria', relation: 'tia', confirm: true }).ok, false);
  assert.deepEqual(parseGuardian({ name: ' Maria ', relation: 'mae', confirm: true }).value, { name: 'Maria', relation: 'mae' });
});

function minorHarness() {
  const students = { g1: [{ id: 's9', name: 'Leo', email: 'leo@x.com', status: 'ACTIVE', birthDate: '2012-05-01', guardian: { name: 'Maria', email: 'maria@x.com' } }] };
  const state = { db: { gyms: [{ ...GYM, contract: nextContract(null, TEXT, 1) }], gymStudents: students, gymContractAccepts: {}, gymConsents: {} } };
  const routes = contractRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; }, readBody: async req => req.body || {},
    readSession: () => ({ id: 'u9', email: 'leo@x.com' }), isAdmin: () => false, audit: () => {},
    db: () => state.db, saveDb: () => {}, now: () => DAY
  });
  const call = async (key, body) => { const res = {}; await routes[key]({ url: '/x?gym=alfa', body, headers: {} }, res); return res; };
  return { state, call };
}

test('for a minor, the guardian accepts the contract and decides on health data, and both are recorded', async () => {
  const h = minorHarness();
  const first = (await h.call('GET /api/academia/meu-contrato')).body;
  assert.deepEqual([first.minor, first.guardianName, first.needsHealth], [true, 'Maria', true]);
  assert.equal((await h.call('POST /api/academia/meu-contrato/aceitar', { version: 1, health: false })).body.code, 'guardian');
  const ok = await h.call('POST /api/academia/meu-contrato/aceitar', { version: 1, health: false, guardian: { name: 'Maria Souza', relation: 'mae', confirm: true } });
  assert.equal(ok.code, 200);
  const accept = h.state.db.gymContractAccepts.g1[0];
  assert.deepEqual([accept.by, accept.guardianName, accept.guardianRelation], ['guardian', 'Maria Souza', 'mae']);
  const consent = lastConsent(h.state.db.gymConsents.g1, 's9');
  assert.deepEqual([consent.granted, consent.by], [false, 'guardian']);
  const after = (await h.call('GET /api/academia/meu-contrato')).body;
  assert.deepEqual([after.pending, after.healthGranted], [false, false]);
});

test('the health choice can be changed later, and the history keeps every decision', async () => {
  const h = minorHarness();
  await h.call('POST /api/academia/meu-contrato/aceitar', { version: 1, health: false, guardian: { name: 'Maria', relation: 'mae', confirm: true } });
  assert.equal((await h.call('POST /api/academia/meu-consentimento', { health: true })).body.code, 'guardian');
  const ok = await h.call('POST /api/academia/meu-consentimento', { health: true, guardian: { name: 'Maria', relation: 'mae', confirm: true } });
  assert.equal(ok.body.healthGranted, true);
  assert.equal(h.state.db.gymConsents.g1.length, 2);
  assert.equal((await h.call('GET /api/academia/meu-contrato')).body.healthGranted, true);
});

import { healthAllowed } from '../gyms/contract.js';
import { withoutHealth } from '../coach/jobs.js';

test('the Coach gets health data only from students who authorised it, and from anyone outside a gym', () => {
  const db = { gyms: [{ id: 'g1' }], gymStudents: { g1: [{ id: 's1', email: 'ana@x.com', status: 'ACTIVE' }, { id: 's2', email: 'bia@x.com', status: 'CANCELLED' }] }, gymConsents: {} };
  assert.equal(healthAllowed(db, { email: 'ana@x.com' }), false);
  assert.equal(healthAllowed(db, { email: 'bia@x.com' }), true);
  assert.equal(healthAllowed(db, { email: 'solo@x.com' }), true);
  db.gymConsents.g1 = [{ studentId: 's1', kind: 'health', granted: true, at: 1 }];
  assert.equal(healthAllowed(db, { email: 'ANA@x.com' }), true);
  db.gymConsents.g1.push({ studentId: 's1', kind: 'health', granted: false, at: 2 });
  assert.equal(healthAllowed(db, { email: 'ana@x.com' }), false);
  const S = { coach: { share: { records: true } } };
  assert.deepEqual(withoutHealth(S).coach.share, { records: true, measurements: false, health: false });
  assert.equal(S.coach.share.health, undefined);
});
