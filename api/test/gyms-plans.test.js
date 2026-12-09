import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePlan, addPlan, setPlanActive } from '../gyms/plans.js';
import { planRoutes, isGymManager } from '../gyms/plan-routes.js';

const GYM = { id: 'g1', slug: 'alfa', staff: [{ userId: 'gerente', role: 'manager' }, { userId: 'rec', role: 'reception' }] };
const isAdmin = u => u.id === 'owner';

test('a plan needs a name of 2 to 60 letters and a positive whole price', () => {
  assert.equal(parsePlan({ name: 'A', priceCents: 100 }).code, 'name');
  assert.equal(parsePlan({ name: 'x'.repeat(61), priceCents: 100 }).code, 'name');
  assert.equal(parsePlan({ name: 'Musculação', priceCents: 0 }).code, 'price');
  assert.equal(parsePlan({ name: 'Musculação', priceCents: 89.9 }).code, 'price');
  assert.deepEqual(parsePlan({ name: '  Musculação  ', priceCents: 8990 }).value, { name: 'Musculação', priceCents: 8990 });
});

test('two plans cannot share a name, whatever the case', () => {
  const first = addPlan([], { name: 'Mensal', priceCents: 9990 }, { id: 'p1', now: 1 });
  assert.throws(() => addPlan(first.plans, { name: 'MENSAL', priceCents: 5000 }, { id: 'p2', now: 2 }), err => err.code === 'duplicate');
});

test('a plan can be deactivated and reactivated; unknown ids fail', () => {
  const list = addPlan([], { name: 'Mensal', priceCents: 9990 }, { id: 'p1', now: 1 }).plans;
  const off = setPlanActive(list, 'p1', false);
  assert.equal(off[0].active, false);
  assert.equal(setPlanActive(off, 'p1', true)[0].active, true);
  assert.throws(() => setPlanActive(list, 'nope', false), err => err.code === 'not-found');
});

test('only the manager (or a server admin) counts as manager', () => {
  assert.equal(isGymManager({ user: { id: 'gerente' }, gym: GYM, isAdmin }), true);
  assert.equal(isGymManager({ user: { id: 'owner' }, gym: GYM, isAdmin }), true);
  assert.equal(isGymManager({ user: { id: 'rec' }, gym: GYM, isAdmin }), false);
});

function harness(sessionUser) {
  const state = { db: { gyms: [GYM], gymPlans: {} }, saves: 0 };
  const routes = planRoutes({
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

test('the manager creates a plan, and the list shows it', async () => {
  const h = harness({ id: 'gerente' });
  const created = {};
  await h.routes['POST /api/academia/planos']({ url: '/api/academia/planos?gym=alfa', body: { name: 'Mensal', priceCents: 9990 } }, created);
  assert.equal(created.code, 200);
  const list = {};
  await h.routes['GET /api/academia/planos']({ url: '/api/academia/planos?gym=alfa' }, list);
  assert.equal(list.body.plans[0].name, 'Mensal');
  assert.equal(h.state.saves, 1);
});

test('reception can read plans but cannot create or deactivate them', async () => {
  const h = harness({ id: 'rec' });
  const res = {};
  await h.routes['POST /api/academia/planos']({ url: '/api/academia/planos?gym=alfa', body: { name: 'Mensal', priceCents: 9990 } }, res);
  assert.equal(res.code, 403);
  const off = {};
  await h.routes['POST /api/academia/planos/ativar']({ url: '/api/academia/planos/ativar?gym=alfa', body: { id: 'x', active: false } }, off);
  assert.equal(off.code, 403);
  assert.equal(h.state.saves, 0);
});

test('a student (no staff role) gets 403 and nothing is written', async () => {
  const h = harness({ id: 'aluno' });
  const res = {};
  await h.routes['POST /api/academia/planos']({ url: '/api/academia/planos?gym=alfa', body: { name: 'Mensal', priceCents: 9990 } }, res);
  assert.equal(res.code, 403);
  assert.equal(h.state.saves, 0);
});
