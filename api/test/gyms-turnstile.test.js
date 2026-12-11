import test from 'node:test';
import assert from 'node:assert/strict';
import { decideEntry, recordEntry, currentPeriodUtc, HISTORY_LIMIT } from '../gyms/access-control.js';
import { turnstileRoutes } from '../gyms/turnstile-routes.js';

const ACTIVE = { id: 'a1', name: 'Ana', status: 'ACTIVE' };
const PAID = [{ studentId: 'a1', period: '2026-12' }];
const isAdmin = u => u.id === 'owner';
const GYM = { id: 'g1', slug: 'alfa', staff: [{ userId: 'rec', role: 'reception' }] };
const NOW = Date.UTC(2026, 11, 9, 12);
const SECRET = 'test-secret';

test('an active student with this month paid gets in', () => {
  assert.deepEqual(decideEntry({ student: ACTIVE, payments: PAID, period: '2026-12' }), { allowed: true, reason: 'ok' });
});

test('every other case is refused with its reason', () => {
  assert.equal(decideEntry({ student: null, payments: PAID, period: '2026-12' }).reason, 'not-found');
  assert.equal(decideEntry({ student: { ...ACTIVE, status: 'CANCELLED' }, payments: PAID, period: '2026-12' }).reason, 'cancelled');
  assert.equal(decideEntry({ student: { ...ACTIVE, status: 'SUSPENDED' }, payments: PAID, period: '2026-12' }).reason, 'suspended');
  assert.equal(decideEntry({ student: { ...ACTIVE, status: 'ENROLLED' }, payments: PAID, period: '2026-12' }).reason, 'not-active');
  assert.equal(decideEntry({ student: ACTIVE, payments: [], period: '2026-12' }).reason, 'unpaid');
});

test('last month payment does not open the gate this month', () => {
  assert.equal(decideEntry({ student: ACTIVE, payments: PAID, period: '2027-01' }).reason, 'unpaid');
});

test('the period comes from the clock in UTC', () => {
  assert.equal(currentPeriodUtc(NOW), '2026-12');
});

test('history keeps only the last entries', () => {
  let h = [];
  for (let i = 0; i < HISTORY_LIMIT + 5; i++) h = recordEntry(h, { id: String(i) });
  assert.equal(h.length, HISTORY_LIMIT);
  assert.equal(h[0].id, '5');
});

function harness(sessionUser, { students = [ACTIVE], payments = PAID } = {}) {
  const state = { db: { gyms: [GYM], gymStudents: { g1: students }, gymPayments: { g1: payments }, gymEntries: {} }, saves: 0 };
  const routes = turnstileRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body || {},
    readSession: () => sessionUser,
    isAdmin,
    audit: () => {},
    db: () => state.db,
    saveDb: () => { state.saves++; },
    secret: SECRET,
    now: () => state.now ?? NOW
  });
  return { state, routes };
}

test('reception lets a paid active student in and the entry is logged', async () => {
  const h = harness({ id: 'rec' });
  const res = {};
  await h.routes['POST /api/academia/catraca/entrada']({ url: '/api/academia/catraca/entrada?gym=alfa', body: { studentId: 'a1' } }, res);
  assert.equal(res.body.entry.allowed, true);
  assert.equal(h.state.db.gymEntries.g1.length, 1);
  assert.equal(h.state.saves, 1);
});

test('an unpaid student is refused, and the refusal is still logged', async () => {
  const h = harness({ id: 'rec' }, { payments: [] });
  const res = {};
  await h.routes['POST /api/academia/catraca/entrada']({ url: '/api/academia/catraca/entrada?gym=alfa', body: { studentId: 'a1' } }, res);
  assert.equal(res.body.entry.allowed, false);
  assert.equal(res.body.entry.reason, 'unpaid');
});

test('a student (no staff role) cannot use the turnstile', async () => {
  const h = harness({ id: 'aluno' });
  const res = {};
  await h.routes['POST /api/academia/catraca/entrada']({ url: '/api/academia/catraca/entrada?gym=alfa', body: { studentId: 'a1' } }, res);
  assert.equal(res.code, 403);
  assert.equal(h.state.saves, 0);
});
