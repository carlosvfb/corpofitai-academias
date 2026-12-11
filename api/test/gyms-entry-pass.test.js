import test from 'node:test';
import assert from 'node:assert/strict';
import { issuePass, checkPass, PASS_TTL_SEC } from '../gyms/entry-pass.js';
import { turnstileRoutes } from '../gyms/turnstile-routes.js';

const SECRET = 'test-secret';
const NOW = Date.UTC(2026, 11, 9, 12);
const GYM = { id: 'g1', slug: 'alfa', staff: [{ userId: 'rec', role: 'reception' }] };
const OTHER = { id: 'g2', slug: 'beta', staff: [{ userId: 'rec', role: 'reception' }] };
const ANA = { id: 'a1', name: 'Ana', email: 'Ana@Mail.com', status: 'ACTIVE' };
const BIA = { id: 'b1', name: 'Bia', email: 'bia@mail.com', status: 'ACTIVE' };
const PAID = [{ studentId: 'a1', period: '2026-12' }];

test('a pass is checked by the gym it was made for, until it expires', () => {
  const { token, expiresAt } = issuePass({ secret: SECRET, gymId: 'g1', studentId: 'a1', nowMs: NOW, nonce: 'nonce12345' });
  assert.equal(expiresAt, NOW + PASS_TTL_SEC * 1000);
  assert.deepEqual(checkPass({ secret: SECRET, gymId: 'g1', token, nowMs: NOW + 1000 }), { ok: true, studentId: 'a1', nonce: 'nonce12345' });
  assert.deepEqual(checkPass({ secret: SECRET, gymId: 'g1', token, nowMs: expiresAt + 1 }), { ok: false, reason: 'expired-qr', studentId: 'a1' });
  assert.equal(checkPass({ secret: SECRET, gymId: 'g2', token, nowMs: NOW }).reason, 'invalid-qr');
  assert.equal(checkPass({ secret: 'other-secret', gymId: 'g1', token, nowMs: NOW }).reason, 'invalid-qr');
});

test('a changed or made-up pass is refused, never read as someone else', () => {
  const { token } = issuePass({ secret: SECRET, gymId: 'g1', studentId: 'a1', nowMs: NOW });
  const forged = token.replace('.a1.', '.b1.');
  assert.deepEqual(checkPass({ secret: SECRET, gymId: 'g1', token: forged, nowMs: NOW }), { ok: false, reason: 'invalid-qr' });
  const later = token.split('.'); later[2] = (parseInt(later[2], 36) + 3600).toString(36);
  assert.equal(checkPass({ secret: SECRET, gymId: 'g1', token: later.join('.'), nowMs: NOW }).reason, 'invalid-qr');
  for (const junk of ['', 'hello', 'CFA1.a1', 'https://x.y/?a=1', 'CFA1.a1.zz.nonce12345.ççççççççççççççççççççççç', null, 42]) {
    assert.equal(checkPass({ secret: SECRET, gymId: 'g1', token: junk, nowMs: NOW }).reason, 'invalid-qr', String(junk));
  }
});

function harness(user, { students = [ANA, BIA], payments = PAID } = {}) {
  const state = { db: { gyms: [GYM, OTHER], gymStudents: { g1: students, g2: [] }, gymPayments: { g1: payments }, gymEntries: {} }, now: NOW };
  const routes = turnstileRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body || {},
    readSession: () => user.current,
    isAdmin: () => false,
    audit: () => {},
    db: () => state.db,
    saveDb: () => {},
    secret: SECRET,
    now: () => state.now
  });
  const call = async (route, url, body) => { const res = {}; await routes[route]({ url, body }, res); return res };
  return { state, call };
}

const passFor = async (h, user, slug = 'alfa') => { user.current = user.student; const r = await h.call('GET /api/academia/passe', `/api/academia/passe?gym=${slug}`); return r };
const scan = async (h, user, qr, slug = 'alfa') => { user.current = { id: 'rec' }; return h.call('POST /api/academia/catraca/entrada', `/api/academia/catraca/entrada?gym=${slug}`, { qr }) };

test('a paid student shows the QR and reception lets them in, once', async () => {
  const user = { student: { id: 'u1', email: ' ana@mail.com ' } };
  const h = harness(user);
  const pass = await passFor(h, user);
  assert.equal(pass.code, 200);
  assert.equal(pass.body.name, 'Ana');
  assert.deepEqual(pass.body.access, { allowed: true, reason: 'ok' });
  const first = await scan(h, user, pass.body.token);
  assert.equal(first.body.entry.allowed, true);
  assert.equal(first.body.entry.studentId, 'a1');
  assert.equal(first.body.entry.via, 'qr');
  const again = await scan(h, user, pass.body.token);
  assert.deepEqual([again.body.entry.allowed, again.body.entry.reason], [false, 'reused-qr']);
});

test('an unpaid student still gets a QR, told why, and the turnstile refuses it', async () => {
  const user = { student: { id: 'u2', email: 'bia@mail.com' } };
  const h = harness(user);
  const pass = await passFor(h, user);
  assert.deepEqual(pass.body.access, { allowed: false, reason: 'unpaid' });
  const r = await scan(h, user, pass.body.token);
  assert.deepEqual([r.body.entry.allowed, r.body.entry.reason, r.body.entry.name], [false, 'unpaid', 'Bia']);
});

test('an old screenshot and another gym\'s QR are refused and logged', async () => {
  const user = { student: { id: 'u1', email: 'ana@mail.com' } };
  const h = harness(user);
  const pass = await passFor(h, user);
  h.state.now = NOW + 5 * 60 * 1000;
  assert.equal((await scan(h, user, pass.body.token)).body.entry.reason, 'expired-qr');
  h.state.now = NOW;
  assert.equal((await scan(h, user, pass.body.token, 'beta')).body.entry.reason, 'invalid-qr');
  assert.equal(h.state.db.gymEntries.g1.length, 1);
  assert.equal(h.state.db.gymEntries.g2.length, 1);
});

test('only a student of the gym gets a pass, and only when signed in', async () => {
  const user = { student: { id: 'u9', email: 'ninguem@mail.com' } };
  const h = harness(user);
  assert.deepEqual([(await passFor(h, user)).code, (await passFor(h, user)).body.code], [404, 'not-student']);
  user.student = null;
  assert.equal((await passFor(h, user)).code, 401);
});
