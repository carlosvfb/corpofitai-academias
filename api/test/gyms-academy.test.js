import test from 'node:test';
import assert from 'node:assert/strict';
import { academyRoutes } from '../gyms/academy-routes.js';
import { canManageGym, addStaff, removeStaff, staffRole } from '../gyms/access.js';
import { parseStudent, addStudent, setStatus } from '../gyms/students.js';

const GYM = { id: 'g1', slug: 'alfa', name: 'Alfa', staff: [{ userId: 'rec1', role: 'reception' }] };
const isAdmin = u => u.id === 'owner';

test('only the gym team or a server admin can manage a gym', () => {
  assert.equal(canManageGym({ user: { id: 'rec1' }, gym: GYM, isAdmin }), true);
  assert.equal(canManageGym({ user: { id: 'owner' }, gym: GYM, isAdmin }), true);
  assert.equal(canManageGym({ user: { id: 'aluno' }, gym: GYM, isAdmin }), false);
  assert.equal(canManageGym({ user: null, gym: GYM, isAdmin }), false);
});

test('staff are added and removed by user id, one role each', () => {
  const g = addStaff(GYM, 'rec1', 'manager');
  assert.equal(staffRole(g, 'rec1'), 'manager');
  assert.equal(g.staff.length, 1);
  assert.equal(staffRole(removeStaff(g, 'rec1'), 'rec1'), null);
  assert.throws(() => addStaff(GYM, 'x', 'dono'), err => err.code === 'role');
});

test('a student needs a name and a valid e-mail, and no CPF is stored', () => {
  assert.equal(parseStudent({ name: '', email: 'a@b.co' }).code, 'name');
  assert.equal(parseStudent({ name: 'Ana', email: 'nao-e-email' }).code, 'email');
  const r = parseStudent({ name: 'Ana Teste', email: 'Ana@Teste.example', cpf: '000.000.000-00', phone: '11999990000' });
  assert.equal(r.value.email, 'ana@teste.example');
  assert.equal('cpf' in r.value, false);
  assert.equal(r.value.status, 'ENROLLED');
});

test('the same e-mail cannot be enrolled twice while active', () => {
  const first = addStudent([], parseStudent({ name: 'Ana', email: 'ana@x.co' }).value, { id: 'a1', now: 1 });
  assert.throws(() => addStudent(first.students, parseStudent({ name: 'Ana 2', email: 'ana@x.co' }).value, { id: 'a2', now: 2 }), err => err.code === 'email-taken');
});

test('a cancelled student frees the e-mail for a new enrolment', () => {
  const first = addStudent([], parseStudent({ name: 'Ana', email: 'ana@x.co' }).value, { id: 'a1', now: 1 });
  const cancelled = setStatus(first.students, 'a1', 'CANCELLED', { now: 2 });
  const again = addStudent(cancelled.students, parseStudent({ name: 'Ana', email: 'ana@x.co' }).value, { id: 'a2', now: 3 });
  assert.equal(again.students.length, 2);
});

test('an unknown status or student is refused', () => {
  const first = addStudent([], parseStudent({ name: 'Ana', email: 'ana@x.co' }).value, { id: 'a1', now: 1 });
  assert.throws(() => setStatus(first.students, 'a1', 'VIP', { now: 2 }), err => err.code === 'status');
  assert.throws(() => setStatus(first.students, 'zz', 'ACTIVE', { now: 2 }), err => err.code === 'not-found');
});

function harness({ gyms = [GYM], sessionUser = null } = {}) {
  const state = { db: { gyms, gymStudents: {} }, saves: 0 };
  const routes = academyRoutes({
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

test('anonymous visitors get 401 and nothing is written', async () => {
  const h = harness();
  const res = {};
  await h.routes['POST /api/academia/alunos']({ url: '/api/academia/alunos?gym=alfa', body: { name: 'Ana', email: 'a@b.co' } }, res);
  assert.equal(res.code, 401);
  assert.equal(h.state.saves, 0);
});

test('a student of the gym cannot list its students', async () => {
  const h = harness({ sessionUser: { id: 'aluno' } });
  const res = {};
  await h.routes['GET /api/academia/alunos']({ url: '/api/academia/alunos?gym=alfa' }, res);
  assert.equal(res.code, 403);
});

test('reception enrols a student, and the list shows it', async () => {
  const h = harness({ sessionUser: { id: 'rec1' } });
  const created = {};
  await h.routes['POST /api/academia/alunos']({ url: '/api/academia/alunos?gym=alfa', body: { name: 'Ana', email: 'ana@x.co' } }, created);
  assert.equal(created.code, 200);
  const list = {};
  await h.routes['GET /api/academia/alunos']({ url: '/api/academia/alunos?gym=alfa' }, list);
  assert.equal(list.body.students.length, 1);
  assert.equal(h.state.saves, 1);
});

test('an unknown gym answers 404', async () => {
  const h = harness({ sessionUser: { id: 'owner' } });
  const res = {};
  await h.routes['GET /api/academia/alunos']({ url: '/api/academia/alunos?gym=nao-existe' }, res);
  assert.equal(res.code, 404);
});
