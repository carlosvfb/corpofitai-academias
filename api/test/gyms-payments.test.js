import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePayment, addPayment, periodStatus } from '../gyms/payments.js';
import { paymentRoutes } from '../gyms/payment-routes.js';

const GOOD = { studentId: 'a1', amountCents: 9990, method: 'PIX', period: '2026-12', paidOn: '2026-12-05' };
const GYM = { id: 'g1', slug: 'alfa', staff: [{ userId: 'rec1', role: 'reception' }, { userId: 'man1', role: 'manager' }] };
const isAdmin = u => u.id === 'owner';

test('a payment needs a student, a positive whole amount, a known method, a month and a date', () => {
  assert.equal(parsePayment({ ...GOOD, studentId: '' }).code, 'student');
  assert.equal(parsePayment({ ...GOOD, amountCents: 0 }).code, 'amount');
  assert.equal(parsePayment({ ...GOOD, amountCents: 99.9 }).code, 'amount');
  assert.equal(parsePayment({ ...GOOD, amountCents: 99_999_999 }).code, 'amount');
  assert.equal(parsePayment({ ...GOOD, method: 'BOLETO' }).code, 'method');
  assert.equal(parsePayment({ ...GOOD, period: '2026-13' }).code, 'period');
  assert.equal(parsePayment({ ...GOOD, paidOn: '05/12/2026' }).code, 'paidOn');
  assert.equal(parsePayment(GOOD).ok, true);
});

test('no card number is stored: only the method is kept', () => {
  const r = parsePayment({ ...GOOD, method: 'CARTAO_MAQUININHA', cardNumber: '4111111111111111' });
  assert.equal(r.ok, true);
  assert.equal('cardNumber' in r.value, false);
});

test('a student pays a month only once', () => {
  const first = addPayment([], parsePayment(GOOD).value, { id: 'p1', now: 1 });
  assert.throws(() => addPayment(first.payments, parsePayment(GOOD).value, { id: 'p2', now: 2 }), err => err.code === 'already-paid');
  const nextMonth = addPayment(first.payments, parsePayment({ ...GOOD, period: '2027-01' }).value, { id: 'p3', now: 3 });
  assert.equal(nextMonth.payments.length, 2);
});

test('the period view marks each active student paid or open, and skips cancelled ones', () => {
  const students = [
    { id: 'a1', name: 'Ana', status: 'ACTIVE' },
    { id: 'a2', name: 'Bia', status: 'ENROLLED' },
    { id: 'a3', name: 'Caio', status: 'CANCELLED' }
  ];
  const payments = addPayment([], parsePayment(GOOD).value, { id: 'p1', now: 1 }).payments;
  const rows = periodStatus(students, payments, '2026-12');
  assert.deepEqual(rows.map(r => [r.name, r.paid]), [['Ana', true], ['Bia', false]]);
});

function harness({ sessionUser = { id: 'rec1' }, students = [{ id: 'a1', name: 'Ana', status: 'ACTIVE' }] } = {}) {
  const state = { db: { gyms: [GYM], gymStudents: { g1: students }, gymPayments: {} }, saves: 0 };
  const routes = paymentRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body || {},
    readSession: () => sessionUser,
    isAdmin,
    audit: () => {},
    db: () => state.db,
    saveDb: () => { state.saves++; },
    now: () => 9
  });
  return { state, routes };
}

test('the manager registers a payment, then the period view shows it paid', async () => {
  const h = harness({ sessionUser: { id: 'man1' } });
  const created = {};
  await h.routes['POST /api/academia/mensalidades']({ url: '/api/academia/mensalidades?gym=alfa', body: GOOD }, created);
  assert.equal(created.code, 200);
  const view = {};
  await h.routes['GET /api/academia/mensalidades']({ url: '/api/academia/mensalidades?gym=alfa&period=2026-12' }, view);
  assert.equal(view.body.status[0].paid, true);
  assert.equal(h.state.saves, 1);
});

test('a payment for a student that is not in this gym answers 404', async () => {
  const h = harness({ sessionUser: { id: 'man1' }, students: [] });
  const res = {};
  await h.routes['POST /api/academia/mensalidades']({ url: '/api/academia/mensalidades?gym=alfa', body: GOOD }, res);
  assert.equal(res.code, 404);
  assert.equal(h.state.saves, 0);
});

test('a student (not staff) gets 403 and nothing is written', async () => {
  const h = harness({ sessionUser: { id: 'aluno' } });
  const res = {};
  await h.routes['POST /api/academia/mensalidades']({ url: '/api/academia/mensalidades?gym=alfa', body: GOOD }, res);
  assert.equal(res.code, 403);
  assert.equal(h.state.saves, 0);
});

test('reception cannot register a payment by hand: it would let the student in', async () => {
  const h = harness();
  const res = {};
  await h.routes['POST /api/academia/mensalidades']({ url: '/api/academia/mensalidades?gym=alfa', body: GOOD }, res);
  assert.equal(res.code, 403);
  assert.equal(res.body.code, 'manager-only');
  assert.equal(h.state.saves, 0);
});
