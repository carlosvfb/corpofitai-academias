import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { rejectionMessage, refusalMessage, mpKey, addState, consumeState, connectionFrom, publicConnection, sellerToken, preapprovalBody, recordMpPayment, verifySignature, periodOf, externalRef } from '../gyms/mp.js';
import { mpRoutes } from '../gyms/mp-routes.js';

const SECRET = 'x'.repeat(40);
const key = mpKey(SECRET);
const NOW = Date.parse('2026-12-20T15:00:00Z');

test('oauth state is single use and expires', () => {
  const { state, states } = addState([], { gymId: 'g1', userId: 'u1', now: NOW });
  assert.equal(consumeState(states, state, NOW + 11 * 60e3).entry, null);
  const first = consumeState(states, state, NOW + 1000);
  assert.equal(first.entry.gymId, 'g1');
  assert.equal(consumeState(first.states, state, NOW + 2000).entry, null);
});

test('tokens are sealed and the public view never shows them', () => {
  const conn = connectionFrom({ access_token: 'APP_USR-secret', refresh_token: 'TG-r', user_id: 77, public_key: 'APP_USR-pub', expires_in: 15552000 }, { key, gymId: 'g1', now: NOW, by: 'u1' });
  assert.equal(JSON.stringify(conn).includes('APP_USR-secret'), false);
  const pub = publicConnection(conn, NOW);
  assert.equal(pub.connected, true);
  assert.equal(pub.publicKey, 'APP_USR-pub');
  assert.equal(JSON.stringify(pub).includes('TG-r'), false);
});

test('a sealed token copied to another gym does not open', async () => {
  const conn = connectionFrom({ access_token: 'APP_USR-secret', user_id: 1 }, { key, gymId: 'g1', now: NOW });
  const out = await sellerToken({ conn, key, gymId: 'g2', cfg: {}, fetchImpl: null, now: NOW });
  assert.equal(out.token, null);
  assert.equal(out.conn.needsReauth, true);
});

test('the token is renewed near expiry and the new refresh token replaces the old', async () => {
  const conn = connectionFrom({ access_token: 'old', refresh_token: 'r1', user_id: 1, expires_in: 3600 }, { key, gymId: 'g1', now: NOW });
  let sent = null;
  const fetchImpl = async (_u, o) => { sent = JSON.parse(o.body); return { ok: true, status: 200, text: async () => JSON.stringify({ access_token: 'new', refresh_token: 'r2', user_id: 1, expires_in: 15552000 }) }; };
  const out = await sellerToken({ conn, key, gymId: 'g1', cfg: { appId: 'a', clientSecret: 's' }, fetchImpl, now: NOW });
  assert.equal(sent.grant_type, 'refresh_token');
  assert.equal(sent.refresh_token, 'r1');
  assert.equal(out.token, 'new');
});

test('a card typed at the desk makes an authorized subscription; without it, pending', () => {
  const base = { gym: { name: 'Demo Fit' }, student: { email: 'a@b.com' }, priceCents: 12990, planName: 'Mensal', externalReference: 'cf_1', backUrl: 'https://x/r' };
  const desk = preapprovalBody({ ...base, cardTokenId: 'tok_abcdef12' });
  assert.equal(desk.status, 'authorized');
  assert.equal(desk.card_token_id, 'tok_abcdef12');
  assert.equal(desk.auto_recurring.transaction_amount, 129.9);
  const link = preapprovalBody(base);
  assert.equal(link.status, 'pending');
  assert.equal('card_token_id' in link, false);
  assert.throws(() => preapprovalBody({ ...base, priceCents: 0 }), /valor/);
});

test('a charge is recorded once, and moves to the next open month when this one was paid at the desk', () => {
  const paid = [{ studentId: 's1', period: '2026-12', method: 'PIX' }];
  const a = recordMpPayment(paid, { studentId: 's1', mpPaymentId: 99, amount: 129.9, dateIso: '2026-12-20T10:00:00Z', id: 'p1', now: NOW });
  assert.equal(a.payment.period, '2027-01');
  assert.equal(a.payment.amountCents, 12990);
  assert.equal(recordMpPayment(a.payments, { studentId: 's1', mpPaymentId: 99, amount: 129.9, dateIso: '2026-12-20', id: 'p2', now: NOW }).payment, null);
  assert.equal(periodOf('2027-01-01T01:00:00Z'), '2026-12');
});

test('webhook signature follows the documented manifest', () => {
  const secret = 'whsec';
  const ts = '1700000000';
  const v1 = crypto.createHmac('sha256', secret).update(`id:abc123;request-id:req-1;ts:${ts};`).digest('hex');
  assert.equal(verifySignature({ secret, xSignature: `ts=${ts},v1=${v1}`, xRequestId: 'req-1', dataId: 'ABC123' }), true);
  assert.equal(verifySignature({ secret, xSignature: `ts=${ts},v1=${v1}`, xRequestId: 'req-2', dataId: 'ABC123' }), false);
  assert.equal(verifySignature({ secret, xSignature: '', dataId: 'x' }), false);
});

test('external reference is short and safe', () => {
  const r = externalRef('g_1!', 's/2');
  assert.match(r, /^[A-Za-z0-9_-]{1,64}$/);
});

/* ---------- rotas ---------- */
function harness({ responses = {}, role = 'reception' } = {}) {
  const state = { db: {
    gyms: [{ id: 'g1', slug: 'demo', name: 'Demo Fit', staff: [{ userId: 'm1', role: 'manager' }, { userId: 'r1', role }] }],
    gymStudents: { g1: [{ id: 's1', name: 'Ana', email: 'ana@x.com', planName: 'Mensal', status: 'ACTIVE' }] },
    gymPlans: { g1: [{ name: 'Mensal', priceCents: 12990, active: true }] },
    gymPayments: { g1: [] }
  } };
  state.db.gymMp = { g1: connectionFrom({ access_token: 'APP_USR-seller', user_id: 555, public_key: 'APP_USR-pub', expires_in: 15552000 }, { key, gymId: 'g1', now: NOW }) };
  const calls = [];
  const fetchImpl = async (url, o = {}) => {
    calls.push({ url, method: o.method || 'GET', body: o.body ? JSON.parse(o.body) : null, auth: o.headers?.Authorization, session: o.headers?.['X-meli-session-id'] });
    const k = `${o.method || 'GET'} ${url.replace('https://api.mercadopago.com', '').split('?')[0]}`;
    const r = responses[k] || { status: 404, body: {} };
    return { ok: r.status < 300, status: r.status, text: async () => JSON.stringify(r.body) };
  };
  let user = { id: 'r1', email: 'r@x.com' };
  const counter = { saves: 0 };
  const routes = mpRoutes({
    json: (res, code, body) => { res.code = code; res.body = body; },
    readBody: async req => req.body, readSession: () => user, isAdmin: () => false, audit: () => {},
    db: () => state.db, saveDb: () => { counter.saves++; }, secret: SECRET, fetchImpl, now: () => NOW,
    env: { MP_APP_ID: 'app', MP_CLIENT_SECRET: 'cs', MP_OAUTH_REDIRECT_URI: 'https://api.test/api/mp/oauth/callback', MP_WEBHOOK_SECRET: '' }
  });
  return { state, calls, routes, as: u => { user = u; }, get saves() { return counter.saves; } };
}
const call = async (h, key, url, body, headers = {}) => { const res = { writeHead() {}, end() {} }; await h.routes[key]({ url, body, headers }, res); return res; };

test('reception creates an active automatic debit from the card token, with the plan price and the gym token', async () => {
  const h = harness({ responses: { 'POST /preapproval': { status: 201, body: { id: 'pre1', status: 'authorized', auto_recurring: { transaction_amount: 129.9 }, next_payment_date: '2027-01-20' } } } });
  const res = await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234', amount: 1 });
  assert.equal(res.code, 200);
  assert.equal(res.body.status, 'authorized');
  const sent = h.calls[0];
  assert.equal(sent.auth, 'Bearer APP_USR-seller');
  assert.equal(sent.body.auto_recurring.transaction_amount, 129.9);
  assert.equal(sent.body.card_token_id, 'tok_abcdef1234');
  assert.equal(JSON.stringify(h.state.db).includes('tok_abcdef1234'), false);
});

test('an invalid card token is refused before calling Mercado Pago', async () => {
  const h = harness();
  const res = await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'bad token!' });
  assert.equal(res.code, 400);
  assert.equal(h.calls.length, 0);
});

test('only the manager connects the account', async () => {
  const h = harness();
  const res = await call(h, 'POST /api/academia/mercadopago/conectar', '/api/academia/mercadopago/conectar?gym=demo', {});
  assert.equal(res.code, 403);
  h.as({ id: 'm1' });
  const ok = await call(h, 'POST /api/academia/mercadopago/conectar', '/api/academia/mercadopago/conectar?gym=demo', {});
  assert.match(ok.body.url, /^https:\/\/auth\.mercadopago\.com\/authorization\?/);
});

test('the webhook re-reads the charge with the gym token and marks the month paid once', async () => {
  const h = harness({ responses: {
    'POST /preapproval': { status: 201, body: { id: 'pre1', status: 'authorized' } },
    'GET /authorized_payments/ap1': { status: 200, body: { id: 'ap1', preapproval_id: 'pre1', transaction_amount: 129.9, debit_date: '2026-12-20T12:00:00Z', payment: { id: 9001, status: 'approved' } } }
  } });
  await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234' });
  for (let i = 0; i < 2; i++) await call(h, 'POST /api/mp/webhook', '/api/mp/webhook?type=subscription_authorized_payment&data.id=ap1', { type: 'subscription_authorized_payment', user_id: 555, data: { id: 'ap1' } });
  const pays = h.state.db.gymPayments.g1;
  assert.equal(pays.length, 1);
  assert.deepEqual([pays[0].period, pays[0].method, pays[0].amountCents], ['2026-12', 'MERCADOPAGO', 12990]);
});

test('a webhook from an unknown seller changes nothing', async () => {
  const h = harness();
  const res = await call(h, 'POST /api/mp/webhook', '/api/mp/webhook?type=payment&data.id=1', { user_id: 999, data: { id: '1' } });
  assert.equal(res.body.ignored, 'unknown-seller');
  assert.equal(h.calls.length, 0);
});

test('a bad webhook signature is refused when the secret is set', async () => {
  const h = harness();
  const routes = mpRoutes({ json: (res, c, b) => { res.code = c; res.body = b; }, readBody: async r => r.body, readSession: () => null, isAdmin: () => false, audit: () => {}, db: () => h.state.db, saveDb: () => {}, secret: SECRET, fetchImpl: async () => { throw new Error('no'); }, env: { MP_WEBHOOK_SECRET: 's' } });
  const res = {};
  await routes['POST /api/mp/webhook']({ url: '/api/mp/webhook?data.id=1', body: {}, headers: { 'x-signature': 'ts=1,v1=' + '0'.repeat(64) } }, res);
  assert.equal(res.code, 401);
});

test('cancel goes to Mercado Pago and the status follows', async () => {
  const h = harness({ responses: {
    'POST /preapproval': { status: 201, body: { id: 'pre1', status: 'authorized' } },
    'PUT /preapproval/pre1': { status: 200, body: { id: 'pre1', status: 'cancelled' } }
  } });
  await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234' });
  const res = await call(h, 'POST /api/academia/assinaturas/acao', '/api/academia/assinaturas/acao?gym=demo', { studentId: 's1', action: 'cancel' });
  assert.equal(res.code, 200);
  assert.equal(res.body.student.subscription.status, 'cancelled');
  const bad = await call(h, 'POST /api/academia/assinaturas/acao', '/api/academia/assinaturas/acao?gym=demo', { studentId: 's1', action: 'authorized' });
  assert.equal(bad.code, 400);
});

test('changing the plan of a student with a live debit updates the amount at Mercado Pago', async () => {
  const h = harness({ responses: {
    'POST /preapproval': { status: 201, body: { id: 'pre1', status: 'authorized', auto_recurring: { transaction_amount: 129.9 } } },
    'PUT /preapproval/pre1': { status: 200, body: { id: 'pre1', status: 'authorized', auto_recurring: { transaction_amount: 199.9 } } }
  } });
  h.state.db.gymPlans.g1.push({ name: 'Premium', priceCents: 19990, active: true });
  await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234' });
  const res = await call(h, 'POST /api/academia/alunos/plano', '/api/academia/alunos/plano?gym=demo', { id: 's1', planName: 'Premium' });
  assert.equal(res.code, 200);
  assert.equal(res.body.debitUpdated, true);
  assert.equal(h.calls.at(-1).body.auto_recurring.transaction_amount, 199.9);
  assert.equal(h.state.db.gymStudents.g1[0].planName, 'Premium');
  assert.equal(h.state.db.gymSubscriptions.g1[0].amountCents, 19990);
});

test('a student without a debit just gets the plan; an inactive plan or removing it with a live debit is refused', async () => {
  const h = harness({ responses: { 'POST /preapproval': { status: 201, body: { id: 'pre1', status: 'authorized' } } } });
  h.state.db.gymPlans.g1.push({ name: 'Velho', priceCents: 5000, active: false });
  assert.equal((await call(h, 'POST /api/academia/alunos/plano', '/api/academia/alunos/plano?gym=demo', { id: 's1', planName: 'Velho' })).code, 400);
  assert.equal((await call(h, 'POST /api/academia/alunos/plano', '/api/academia/alunos/plano?gym=demo', { id: 's1', planName: '' })).code, 200);
  assert.equal(h.calls.length, 0);
  h.state.db.gymStudents.g1[0].planName = 'Mensal';
  await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234' });
  assert.equal((await call(h, 'POST /api/academia/alunos/plano', '/api/academia/alunos/plano?gym=demo', { id: 's1', planName: '' })).body.code, 'live-subscription');
});

test('a sync that brings nothing new does not write the database', async () => {
  const h = harness({ responses: {
    'POST /preapproval': { status: 201, body: { id: 'pre1', status: 'authorized' } },
    'GET /preapproval/pre1': { status: 200, body: { id: 'pre1', status: 'authorized' } },
    'GET /authorized_payments/search': { status: 200, body: { results: [] } }
  } });
  await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234' });
  const res = await call(h, 'POST /api/academia/assinaturas/sincronizar', '/api/academia/assinaturas/sincronizar?gym=demo', {});
  assert.equal(res.body.checked, 1);
  assert.equal(h.saves, 1);
});

test('card refusals are explained in Portuguese', () => {
  assert.match(refusalMessage({ message: 'CC_VAL_433 Credit card validation has failed' }), /não aprovou o cartão/);
  assert.match(refusalMessage({ message: 'something else' }), /recusou: something else/);
  assert.match(refusalMessage(null), /recusou o cartão/);
});

test('an approved card charge for this month makes an enrolled student active', async () => {
  const h = harness({ responses: {
    'POST /preapproval': { status: 201, body: { id: 'pre1', status: 'authorized' } },
    'GET /authorized_payments/ap1': { status: 200, body: { id: 'ap1', preapproval_id: 'pre1', transaction_amount: 129.9, debit_date: '2026-12-20T12:00:00Z', payment: { id: 9001, status: 'approved' } } }
  } });
  h.state.db.gymStudents.g1[0].status = 'ENROLLED';
  await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234' });
  await call(h, 'POST /api/mp/webhook', '/api/mp/webhook?type=subscription_authorized_payment&data.id=ap1', { user_id: 555, data: { id: 'ap1' } });
  assert.equal(h.state.db.gymStudents.g1[0].status, 'ACTIVE');
});

test('cancelling the enrollment cancels the automatic debit first, and keeps the student if Mercado Pago refuses', async () => {
  const ok = harness({ responses: {
    'POST /preapproval': { status: 201, body: { id: 'pre1', status: 'authorized' } },
    'PUT /preapproval/pre1': { status: 200, body: { id: 'pre1', status: 'cancelled' } }
  } });
  await call(ok, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234' });
  const res = await call(ok, 'POST /api/academia/alunos/cancelar', '/api/academia/alunos/cancelar?gym=demo', { id: 's1' });
  assert.equal(res.body.debitCancelled, true);
  assert.equal(ok.state.db.gymStudents.g1[0].status, 'CANCELLED');
  assert.equal(ok.state.db.gymSubscriptions.g1[0].status, 'cancelled');

  const bad = harness({ responses: {
    'POST /preapproval': { status: 201, body: { id: 'pre1', status: 'authorized' } },
    'PUT /preapproval/pre1': { status: 500, body: {} }
  } });
  await call(bad, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234' });
  const refused = await call(bad, 'POST /api/academia/alunos/cancelar', '/api/academia/alunos/cancelar?gym=demo', { id: 's1' });
  assert.equal(refused.code, 502);
  assert.equal(bad.state.db.gymStudents.g1[0].status, 'ACTIVE');
});

test('a student without a debit is simply cancelled', async () => {
  const h = harness();
  const res = await call(h, 'POST /api/academia/alunos/cancelar', '/api/academia/alunos/cancelar?gym=demo', { id: 's1' });
  assert.equal(res.body.debitCancelled, false);
  assert.equal(h.calls.length, 0);
  assert.equal(h.state.db.gymStudents.g1[0].status, 'CANCELLED');
});

test('a refused card shows the real reason from the validation payment Mercado Pago made', async () => {
  const h = harness({ responses: {
    'POST /preapproval': { status: 400, body: { message: 'CC_VAL_433 Credit card validation has failed', status: 400 } },
    'GET /v1/payments/search': { status: 200, body: { results: [{ id: 9, status: 'rejected', status_detail: 'cc_rejected_high_risk' }] } }
  } });
  const res = await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234' });
  assert.equal(res.code, 502);
  assert.match(res.body.error, /antifraude/);
  const search = h.calls.find(x => x.url.includes('/v1/payments/search'));
  const ref = h.calls[0].body.external_reference;
  assert.ok(search.url.includes('external_reference=' + encodeURIComponent(ref)));
  assert.equal(search.auth, 'Bearer APP_USR-seller');
});

test('without a validation payment the refusal keeps the general message', async () => {
  const h = harness({ responses: {
    'POST /preapproval': { status: 400, body: { message: 'CC_VAL_433 Credit card validation has failed' } },
    'GET /v1/payments/search': { status: 200, body: { results: [] } }
  } });
  const res = await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234' });
  assert.match(res.body.error, /não aprovou o cartão/);
});

test('the device id from the panel goes to Mercado Pago as X-meli-session-id, a bad one is dropped', async () => {
  const ok = { 'POST /preapproval': { status: 201, body: { id: 'pre1', status: 'authorized' } } };
  const h = harness({ responses: ok });
  const realShape = 'armor.' + 'a1B2c3D4e5'.repeat(22) + '.x9';
  assert.ok(realShape.length > 200);
  await call(h, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234', deviceId: realShape });
  assert.equal(h.calls[0].session, realShape);
  const h2 = harness({ responses: ok });
  await call(h2, 'POST /api/academia/assinaturas', '/api/academia/assinaturas?gym=demo', { studentId: 's1', cardToken: 'tok_abcdef1234', deviceId: 'bad id<script>' });
  assert.equal(h2.calls[0].session, undefined);
});

test('each rejection code of the card has its own message', () => {
  assert.match(rejectionMessage('cc_rejected_insufficient_amount'), /limite/);
  assert.match(rejectionMessage('cc_rejected_call_for_authorize'), /banco/);
  assert.match(rejectionMessage('cc_rejected_bad_filled_security_code'), /código de segurança/);
  assert.equal(rejectionMessage('nothing_known'), '');
});
