import test from 'node:test';
import assert from 'node:assert/strict';
import { canChangeStaff, findUserByEmail, normalizeEmail } from '../gyms/staff-rules.js';
import { staffRoutes } from '../gyms/staff-routes.js';

const isAdmin = u => u.id === 'owner';
const GYM = { id: 'g1', slug: 'alfa', staff: [{ userId: 'gerente', role: 'manager' }, { userId: 'rec', role: 'reception' }] };

test('finds an account by e-mail regardless of case and spaces', () => {
  const users = [{ id: 'u1', name: 'Ana', email: 'Ana@Alfa.example' }];
  assert.equal(findUserByEmail(users, '  ana@alfa.EXAMPLE ').id, 'u1');
  assert.equal(findUserByEmail(users, 'outro@x.co'), null);
  assert.equal(normalizeEmail(' X@Y.Z '), 'x@y.z');
});

test('a server admin can give any role in any gym', () => {
  assert.equal(canChangeStaff({ actor: { id: 'owner' }, gym: GYM, isAdmin, action: 'add', targetRole: 'manager' }), true);
});

test('a manager adds and removes reception, but not other managers', () => {
  const actor = { id: 'gerente' };
  assert.equal(canChangeStaff({ actor, gym: GYM, isAdmin, action: 'add', targetRole: 'reception' }), true);
  assert.equal(canChangeStaff({ actor, gym: GYM, isAdmin, action: 'add', targetRole: 'manager' }), false);
  assert.equal(canChangeStaff({ actor, gym: GYM, isAdmin, action: 'remove', targetRole: 'manager' }), false);
});

test('reception manages no staff, and a stranger manages none', () => {
  assert.equal(canChangeStaff({ actor: { id: 'rec' }, gym: GYM, isAdmin, action: 'add', targetRole: 'reception' }), false);
  assert.equal(canChangeStaff({ actor: { id: 'quem' }, gym: GYM, isAdmin, action: 'add', targetRole: 'reception' }), false);
  assert.equal(canChangeStaff({ actor: null, gym: GYM, isAdmin, action: 'add', targetRole: 'reception' }), false);
});

function harness({ sessionUser, gym = GYM, users = [{ id: 'nova', name: 'Bia', email: 'bia@alfa.example' }] }) {
  const state = { db: { gyms: [gym], users }, saves: 0 };
  const routes = staffRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body || {},
    readSession: () => sessionUser,
    isAdmin,
    audit: () => {},
    db: () => state.db,
    saveDb: () => { state.saves++; }
  });
  return { state, routes };
}

test('a manager adds a reception member by e-mail', async () => {
  const h = harness({ sessionUser: { id: 'gerente' } });
  const res = {};
  await h.routes['POST /api/academia/equipe']({ url: '/api/academia/equipe?gym=alfa', body: { email: 'bia@alfa.example', role: 'reception' } }, res);
  assert.equal(res.code, 200);
  assert.equal(h.state.db.gyms[0].staff.some(s => s.userId === 'nova' && s.role === 'reception'), true);
  assert.equal(h.state.saves, 1);
});

test('adding someone without an account leaves an invite for their first access', async () => {
  const h = harness({ sessionUser: { id: 'gerente' }, users: [] });
  const res = {};
  await h.routes['POST /api/academia/equipe']({ url: '/api/academia/equipe?gym=alfa', body: { email: 'Ninguem@x.co', role: 'professor' } }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(res.body.invite, { email: 'ninguem@x.co', role: 'professor' });
  assert.equal(h.state.saves, 1);
});

test('reception cannot add anyone', async () => {
  const h = harness({ sessionUser: { id: 'rec' } });
  const res = {};
  await h.routes['POST /api/academia/equipe']({ url: '/api/academia/equipe?gym=alfa', body: { email: 'bia@alfa.example', role: 'reception' } }, res);
  assert.equal(res.code, 403);
  assert.equal(h.state.saves, 0);
});

test('a manager cannot remove another manager', async () => {
  const gym = { ...GYM, staff: [...GYM.staff, { userId: 'outro-gerente', role: 'manager' }] };
  const h = harness({ sessionUser: { id: 'gerente' }, gym });
  const res = {};
  await h.routes['POST /api/academia/equipe/remover']({ url: '/api/academia/equipe/remover?gym=alfa', body: { userId: 'outro-gerente' } }, res);
  assert.equal(res.code, 403);
  assert.equal(h.state.db.gyms[0].staff.length, 3);
});

test('a manager removes reception, and the list drops them', async () => {
  const h = harness({ sessionUser: { id: 'gerente' } });
  const res = {};
  await h.routes['POST /api/academia/equipe/remover']({ url: '/api/academia/equipe/remover?gym=alfa', body: { userId: 'rec' } }, res);
  assert.equal(res.code, 200);
  assert.equal(h.state.db.gyms[0].staff.some(s => s.userId === 'rec'), false);
});

test('an anonymous visitor gets 401 on the staff list', async () => {
  const h = harness({ sessionUser: null });
  const res = {};
  await h.routes['GET /api/academia/equipe']({ url: '/api/academia/equipe?gym=alfa' }, res);
  assert.equal(res.code, 401);
});
