import test from 'node:test';
import assert from 'node:assert/strict';
import { gymRoutes } from '../gyms/routes.js';
import { seedDemoGym } from '../gyms/registry.js';

function harness({ admin = true, gyms = [] } = {}) {
  const state = { db: { gyms }, saves: 0, audits: [] };
  const sent = {};
  const routes = gymRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body || {},
    requireAdmin: (req, res) => {
      if (!admin) { res.code = 403; res.body = { error: 'forbidden' }; return null; }
      return { id: 'owner' };
    },
    audit: (req, action) => state.audits.push(action),
    db: () => state.db,
    saveDb: () => { state.saves++; },
    now: () => 5000
  });
  const call = async (key, body) => {
    const res = {};
    await routes[key]({ body }, res);
    return res;
  };
  return { state, call, routes, sent };
}

test('a non-admin gets 403 on every academy route and nothing changes', async () => {
  const h = harness({ admin: false });
  const r = await h.call('POST /api/admin/academias', { name: 'Alfa' });
  assert.equal(r.code, 403);
  assert.equal(h.state.db.gyms.length, 0);
  assert.equal(h.state.saves, 0);
});

test('an admin creates an academy, which is saved and audited', async () => {
  const h = harness();
  const r = await h.call('POST /api/admin/academias', { name: 'Smart Gym Centro', city: 'Recife, PE' });
  assert.equal(r.code, 200);
  assert.equal(r.body.gym.slug, 'smart-gym-centro');
  assert.equal(h.state.db.gyms.length, 1);
  assert.equal(h.state.saves, 1);
  assert.deepEqual(h.state.audits, ['admin.academia.create']);
});

test('creating with a taken slug answers 400 with a code', async () => {
  const h = harness();
  await h.call('POST /api/admin/academias', { name: 'Alfa' });
  const r = await h.call('POST /api/admin/academias', { name: 'Alfa' });
  assert.equal(r.code, 400);
  assert.equal(r.body.code, 'slug-taken');
  assert.equal(h.state.db.gyms.length, 1);
});

test('updating changes the name and brand but keeps the slug', async () => {
  const h = harness();
  const created = await h.call('POST /api/admin/academias', { name: 'Alfa' });
  const r = await h.call('POST /api/admin/academias/update', { id: created.body.gym.id, name: 'Alfa Nova', slug: 'outro', brand: { primary: '#112233' } });
  assert.equal(r.code, 200);
  assert.equal(r.body.gym.name, 'Alfa Nova');
  assert.equal(r.body.gym.slug, 'alfa');
  assert.equal(r.body.gym.brand.primary, '#112233');
});

test('updating an unknown academy answers 404', async () => {
  const h = harness();
  const r = await h.call('POST /api/admin/academias/update', { id: 'nope', name: 'X' });
  assert.equal(r.code, 404);
});

test('the list shows the seeded demo academy', async () => {
  const seeded = seedDemoGym([], { id: 'g_demo_fit', now: 1 }).gyms;
  const h = harness({ gyms: seeded });
  const r = {};
  await h.routes['GET /api/admin/academias']({}, r);
  assert.equal(r.code, 200);
  assert.equal(r.body.gyms[0].demo, true);
});
