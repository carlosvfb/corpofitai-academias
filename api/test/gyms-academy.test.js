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

test('a student needs a name and a valid e-mail, and a CPF, when given, must be valid', () => {
  assert.equal(parseStudent({ name: '', email: 'a@b.co' }).code, 'name');
  assert.equal(parseStudent({ name: 'Ana', email: 'nao-e-email' }).code, 'email');
  assert.equal(parseStudent({ name: 'Ana Teste', email: 'Ana@Teste.example', cpf: '000.000.000-00' }).code, 'cpf');
  const r = parseStudent({ name: 'Ana Teste', email: 'Ana@Teste.example', cpf: '529.982.247-25', phone: '11999990000' });
  assert.equal(r.value.email, 'ana@teste.example');
  assert.equal(r.value.cpf, '52998224725');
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

test('staff cannot set a student active by hand until the month is paid', async () => {
  const h = harness({ sessionUser: { id: GYM.staff[0].userId } });
  const now = new Date(9).toISOString().slice(0, 7);
  h.state.db.gymStudents = { [GYM.id]: [{ id: 'a1', name: 'Ana', email: 'ana@x.com', status: 'ENROLLED' }] };
  const refused = {};
  await h.routes['POST /api/academia/alunos/status']({ url: `/api/academia/alunos/status?gym=${GYM.slug}`, body: { id: 'a1', status: 'ACTIVE' } }, refused);
  assert.equal(refused.code, 409);
  assert.equal(refused.body.code, 'needs-payment');
  h.state.db.gymPayments = { [GYM.id]: [{ studentId: 'a1', period: now }] };
  const ok = {};
  await h.routes['POST /api/academia/alunos/status']({ url: `/api/academia/alunos/status?gym=${GYM.slug}`, body: { id: 'a1', status: 'ACTIVE' } }, ok);
  assert.equal(ok.code, 200);
  const list = {};
  await h.routes['GET /api/academia/alunos']({ url: `/api/academia/alunos?gym=${GYM.slug}` }, list);
  assert.equal(list.body.students[0].paidThisMonth, true);
});

test('a cancelled student can rejoin as enrolled, unless their e-mail is in use by another student', async () => {
  const h = harness({ sessionUser: { id: GYM.staff[0].userId } });
  h.state.db.gymStudents = { [GYM.id]: [{ id: 'a1', name: 'Ana', email: 'ana@x.com', status: 'CANCELLED' }] };
  const url = `/api/academia/alunos/status?gym=${GYM.slug}`;
  const active = {};
  await h.routes['POST /api/academia/alunos/status']({ url, body: { id: 'a1', status: 'ACTIVE' } }, active);
  assert.equal(active.body.code, 'rejoin-only');
  const ok = {};
  await h.routes['POST /api/academia/alunos/status']({ url, body: { id: 'a1', status: 'ENROLLED' } }, ok);
  assert.equal(ok.code, 200);
  assert.equal(h.state.db.gymStudents[GYM.id][0].status, 'ENROLLED');
  h.state.db.gymStudents[GYM.id] = [{ id: 'a1', name: 'Ana', email: 'ana@x.com', status: 'CANCELLED' }, { id: 'a2', name: 'Ana 2', email: 'ana@x.com', status: 'ACTIVE' }];
  const taken = {};
  await h.routes['POST /api/academia/alunos/status']({ url, body: { id: 'a1', status: 'ENROLLED' } }, taken);
  assert.equal(taken.body.code, 'email-taken');
});

test('reception edits name, e-mail, phone and birth date, keeping status and plan', async () => {
  const h = harness({ sessionUser: { id: 'rec1' } });
  const created = {};
  await h.routes['POST /api/academia/alunos']({ url: '/api/academia/alunos?gym=alfa', body: { name: 'Ana', email: 'ana@x.co', planName: 'Mensal' } }, created);
  const id = created.body.student.id;
  const res = {};
  await h.routes['POST /api/academia/alunos/editar']({ url: '/api/academia/alunos/editar?gym=alfa', body: { id, name: 'Ana Souza', email: 'Ana.Souza@X.co', phone: '11 99999-0000', birthDate: '1950-05-20' } }, res);
  assert.equal(res.code, 200);
  const s = res.body.student;
  assert.deepEqual([s.name, s.email, s.phone, s.birthDate, s.planName, s.status], ['Ana Souza', 'ana.souza@x.co', '11 99999-0000', '1950-05-20', 'Mensal', 'ENROLLED']);
});

test('an edit is refused for a bad e-mail, an e-mail of another student, or a minor without guardian', async () => {
  const h = harness({ sessionUser: { id: 'rec1' } });
  const a = {}, b = {};
  await h.routes['POST /api/academia/alunos']({ url: '/api/academia/alunos?gym=alfa', body: { name: 'Ana', email: 'ana@x.co' } }, a);
  await h.routes['POST /api/academia/alunos']({ url: '/api/academia/alunos?gym=alfa', body: { name: 'Bia', email: 'bia@x.co' } }, b);
  const edit = async body => { const r = {}; await h.routes['POST /api/academia/alunos/editar']({ url: '/api/academia/alunos/editar?gym=alfa', body: { id: a.body.student.id, name: 'Ana', ...body } }, r); return r; };
  assert.equal((await edit({ email: 'nope' })).body.code, 'email');
  assert.equal((await edit({ email: 'bia@x.co' })).body.code, 'email-taken');
  assert.equal((await edit({ email: 'ana@x.co', birthDate: '1962-01-01' })).body.code, 'guardian');
  const missing = {};
  await h.routes['POST /api/academia/alunos/editar']({ url: '/api/academia/alunos/editar?gym=alfa', body: { id: 'none', name: 'X', email: 'x@x.co' } }, missing);
  assert.equal(missing.code, 404);
});
