import test from 'node:test';
import assert from 'node:assert/strict';
import { exportGym, studentAccountsOnlyHere, withoutGym, GYM_KEYS, blobPrefixesOf, eraseConfirmed } from '../gyms/gym-erase.js';
import { eraseRoutes } from '../gyms/erase-routes.js';

const fresh = () => ({
  users: [
    { id: 'u_ana', name: 'Ana', email: 'ana@x.com', pw: { h: 'secret-hash' } },
    { id: 'u_bia', name: 'Bia', email: 'bia@x.com' },
    { id: 'u_prof', name: 'Prof', email: 'prof@x.com' },
    { id: 'u_owner', name: 'Dono', email: 'dono@x.com', admin: true }
  ],
  gyms: [
    { id: 'g1', slug: 'alfa', name: 'Alfa', status: 'paused', staff: [{ userId: 'u_prof', role: 'trainer' }] },
    { id: 'g2', slug: 'beta', name: 'Beta', status: 'active', staff: [] }
  ],
  gymStudents: {
    g1: [{ id: 's1', email: 'ana@x.com', status: 'ACTIVE' }, { id: 's2', email: 'BIA@x.com', status: 'ACTIVE' }, { id: 's3', email: 'prof@x.com', status: 'ACTIVE' }, { id: 's4', email: 'dono@x.com', status: 'ACTIVE' }],
    g2: [{ id: 's9', email: 'bia@x.com', status: 'ACTIVE' }]
  },
  gymPayments: { g1: [{ id: 'p1' }], g2: [{ id: 'p9' }] },
  gymEntries: { g1: [{ id: 'e1' }] },
  gymPlans: { g1: [{ id: 'pl1' }] },
  gymEquipment: { g1: [{ id: 'q1' }] },
  gymContractAccepts: { g1: [{ studentId: 's1', version: 1 }] },
  gymConsents: { g1: [{ studentId: 's1', kind: 'health', granted: true, at: 1 }] },
  gymSubscriptions: { g1: [{ id: 'sub1', studentId: 's1', preapprovalId: 'pre1', status: 'cancelled' }] },
  gymSignedContracts: { g1: [{ id: 'sc1', studentId: 's1', pathname: 'contratos/g1/s1-abc.pdf', at: 1 }] },
  gymContractEvents: { g1: [{ type: 'accepted', at: 1, studentId: 's1', version: 1 }] },
  gymEquipmentLog: { g1: [{ id: 'ml1', deviceId: 'q1', from: 'OK', to: 'MANUTENCAO', at: 1 }] },
  gymEquipmentReports: { g1: [{ id: 'mr1', number: '12', text: 'barulho', status: 'open', at: 1 }] },
  gymMp: { g1: { userId: '777', access: 'v1.sealed.secret', refresh: 'v1.sealed.refresh', connectedAt: 5 } }
});
const isAdmin = u => u.admin === true;

test('only accounts that belong to this gym alone go with it', () => {
  const db = fresh();
  // Bia is also a student of Beta, Prof is staff, the owner is an admin: only Ana goes.
  assert.deepEqual(studentAccountsOnlyHere(db, db.gyms[0], { isAdmin }).map(u => u.id), ['u_ana']);
});

test('the export has every record of the gym, staff names, and never a password', () => {
  const db = fresh();
  const out = exportGym(db, db.gyms[0], { at: 0, accounts: [db.users[0]], stateOf: () => ({ workouts: [1] }) });
  for (const k of GYM_KEYS) assert.ok(Array.isArray(out[k]) && out[k].length > 0, k);
  assert.equal(out.gym.staff[0].email, 'prof@x.com');
  assert.deepEqual(out.studentAccounts[0].state, { workouts: [1] });
  assert.equal(JSON.stringify(out).includes('secret-hash'), false);
  assert.equal(JSON.stringify(out).includes('p9'), false);
});

test('erasing leaves the other gyms untouched and does not change the db it was given', () => {
  const db = fresh();
  const next = withoutGym(db, 'g1');
  assert.deepEqual(next.gyms.map(g => g.id), ['g2']);
  for (const k of GYM_KEYS) assert.equal('g1' in (next[k] || {}), false, k);
  assert.deepEqual(next.gymPayments, { g2: [{ id: 'p9' }] });
  assert.equal(db.gyms.length, 2);
  assert.deepEqual(blobPrefixesOf('g1'), ['logos/g1/', 'apks/g1/', 'contratos/g1/']);
  assert.equal(eraseConfirmed(db.gyms[0], ' alfa '), true);
  assert.equal(eraseConfirmed(db.gyms[0], 'Alfa'), false);
});

function harness(user = { id: 'u_owner', admin: true }) {
  const state = { db: fresh(), saves: 0, removed: [], audits: [] };
  const routes = eraseRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body,
    requireAdmin: (req, res) => (user?.admin ? user : (res.code = 403, null)),
    isAdmin, audit: (req, what) => state.audits.push(what), db: () => state.db, saveDb: () => { state.saves++; },
    readState: id => ({ owner: id }), removeAccount: u => { state.removed.push(u.id); state.db.users = state.db.users.filter(x => x.id !== u.id); },
    now: () => Date.UTC(2026, 11, 25)
  });
  return { state, routes };
}

test('erasing needs the gym paused and its slug typed, then removes everything of it', async () => {
  const h = harness();
  const notPaused = {};
  await h.routes['POST /api/admin/academias/excluir']({ body: { id: 'g2', confirm: 'beta' } }, notPaused);
  assert.equal(notPaused.body.code, 'not-paused');
  const wrong = {};
  await h.routes['POST /api/admin/academias/excluir']({ body: { id: 'g1', confirm: 'alf' } }, wrong);
  assert.equal(wrong.body.code, 'confirm');
  assert.equal(h.state.saves, 0);
  const ok = {};
  await h.routes['POST /api/admin/academias/excluir']({ body: { id: 'g1', confirm: 'alfa', removeAccounts: true } }, ok);
  assert.equal(ok.code, 200);
  assert.deepEqual(h.state.removed, ['u_ana']);
  assert.deepEqual(h.state.db.gyms.map(g => g.id), ['g2']);
  assert.equal('g1' in h.state.db.gymStudents, false);
  assert.deepEqual(ok.body.blobPrefixes, ['logos/g1/', 'apks/g1/', 'contratos/g1/']);
  assert.ok(h.state.audits.includes('admin.academia.excluir'));
});

test('without removeAccounts, the students keep their app accounts', async () => {
  const h = harness();
  const ok = {};
  await h.routes['POST /api/admin/academias/excluir']({ body: { id: 'g1', confirm: 'alfa' } }, ok);
  assert.equal(ok.body.removedAccounts, 0);
  assert.equal(h.state.removed.length, 0);
});

test('the export streams one JSON file with the accounts and their training', async () => {
  const h = harness();
  const chunks = [];
  const res = { writeHead: (code, headers) => { res.code = code; res.headers = headers; }, write: c => chunks.push(c), end: c => chunks.push(c) };
  await h.routes['GET /api/admin/academias/exportar']({ url: '/api/admin/academias/exportar?id=g1' }, res);
  assert.equal(res.code, 200);
  assert.match(res.headers['Content-Disposition'], /academia-alfa-2026-12-25\.json/);
  const out = JSON.parse(chunks.join(''));
  assert.equal(out.format, 'corpofitai-academia-export');
  assert.deepEqual(out.studentAccounts.map(a => [a.id, a.state.owner]), [['u_ana', 'u_ana']]);
  assert.equal(out.gymStudents.length, 4);
});

test('only a server admin can export or erase', async () => {
  const h = harness({ id: 'x' });
  const res = {};
  await h.routes['POST /api/admin/academias/excluir']({ body: { id: 'g1', confirm: 'alfa' } }, res);
  assert.equal(res.code, 403);
  assert.equal(h.state.db.gyms.length, 2);
});

test('the export never carries the Mercado Pago tokens, and erasing removes the connection', () => {
  const db = fresh();
  const out = exportGym(db, db.gyms[0], { at: 0 });
  assert.deepEqual(out.mercadoPago, { sellerId: '777', connectedAt: 5 });
  assert.equal(JSON.stringify(out).includes('sealed'), false);
  assert.equal('g1' in withoutGym(db, 'g1').gymMp, false);
});

test('a gym with an automatic debit still running cannot be erased', async () => {
  const h = harness();
  h.state.db.gymSubscriptions.g1[0].status = 'authorized';
  const res = {};
  await h.routes['POST /api/admin/academias/excluir']({ body: { id: 'g1', confirm: 'alfa' } }, res);
  assert.equal(res.body.code, 'live-subscriptions');
  assert.equal(h.state.db.gyms.length, 2);
});
