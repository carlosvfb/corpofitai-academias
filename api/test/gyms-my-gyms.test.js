import test from 'node:test';
import assert from 'node:assert/strict';
import { gymsForUser, myGymsRoutes } from '../gyms/my-gyms.js';

const isAdmin = u => u.id === 'owner';
const GYMS = [
  { id: 'g1', slug: 'alfa', name: 'Alfa', staff: [{ userId: 'rec', role: 'reception' }], secret: 'x' },
  { id: 'g2', slug: 'beta', name: 'Beta', staff: [{ userId: 'ger', role: 'manager' }] }
];

test('a server admin sees every gym as admin', () => {
  const rows = gymsForUser({ user: { id: 'owner' }, gyms: GYMS, isAdmin });
  assert.deepEqual(rows.map(r => [r.slug, r.role]), [['alfa', 'admin'], ['beta', 'admin']]);
});

test('staff see only their own gyms, with their role', () => {
  assert.deepEqual(gymsForUser({ user: { id: 'rec' }, gyms: GYMS, isAdmin }).map(r => [r.slug, r.role]), [['alfa', 'reception']]);
  assert.deepEqual(gymsForUser({ user: { id: 'aluno' }, gyms: GYMS, isAdmin }), []);
});

test('the staff list and unknown fields never leave the server', () => {
  const [row] = gymsForUser({ user: { id: 'owner' }, gyms: GYMS, isAdmin });
  assert.equal('staff' in row, false);
  assert.equal('secret' in row, false);
});

test('the route answers 401 without a session and lists gyms with one', async () => {
  const make = user => myGymsRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readSession: () => user,
    isAdmin,
    db: () => ({ gyms: GYMS })
  })['GET /api/academia/minhas'];
  const anon = {};
  await make(null)({}, anon);
  assert.equal(anon.code, 401);
  const rec = {};
  await make({ id: 'rec', name: 'Bia' })({}, rec);
  assert.equal(rec.body.user.admin, false);
  assert.equal(rec.body.gyms[0].slug, 'alfa');
});
