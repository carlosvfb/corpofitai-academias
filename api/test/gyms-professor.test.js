import test from 'node:test';
import assert from 'node:assert/strict';
import { gymTrainerSnapshot, PROFESSOR_SCOPES } from '../gyms/trainers-bridge.js';
import { claimStaffInvites, gymSignupAllowed } from '../gyms/signup-gate.js';
import { canChangeStaff } from '../gyms/staff-rules.js';
import { gymsForUser } from '../gyms/my-gyms.js';
import { canManageGym } from '../gyms/access.js';
import { createOrgStore } from '../trainers/org-store.js';
import { createPermissions } from '../permissions.js';

const norm = v => String(v || '').trim().toLowerCase();
const noAdmin = () => false;

function world() {
  return {
    users: [
      { id: 'prof', name: 'Prof', email: 'prof@gym.test' },
      { id: 'ana', name: 'Ana', email: 'ana@mail.test' },
      { id: 'bia', name: 'Bia', email: 'bia@mail.test' },
      { id: 'man', name: 'Gerente', email: 'man@gym.test' }
    ],
    gyms: [{ id: 'g1', slug: 'alfa', name: 'Alfa', status: 'active', staff: [{ userId: 'prof', role: 'professor' }, { userId: 'man', role: 'manager' }] }],
    gymStudents: { g1: [
      { email: 'ANA@mail.test', status: 'ACTIVE' },
      { email: 'bia@mail.test', status: 'CANCELLED' },
      { email: 'sem-conta@mail.test', status: 'ACTIVE' }
    ] }
  };
}

test('the snapshot links every student with an account to every professor, never a cancelled one', () => {
  const s = gymTrainerSnapshot(world(), norm);
  assert.deepEqual(s.gyms, [{ id: 'g1', name: 'Alfa', disabled: false }]);
  assert.deepEqual(s.staff, [{ gymId: 'g1', userId: 'prof' }]);
  assert.deepEqual(s.members, [{ gymId: 'g1', userId: 'ana' }]);
});

test('a gym without professors is left out of the trainer side', () => {
  const db = world();
  db.gyms[0].staff = [{ userId: 'man', role: 'manager' }];
  assert.deepEqual(gymTrainerSnapshot(db, norm), { gyms: [], staff: [], members: [] });
});

test('syncManaged gives the professor the gym student at the professor levels, and takes it back', () => {
  const db = world();
  const org = createOrgStore({ file: null });
  const users = db.users;
  const perms = createPermissions({ org, userById: id => users.find(u => u.id === id) || null, isAdmin: noAdmin, flags: () => ({ trainers: true }) });
  assert.equal(org.syncManaged(gymTrainerSnapshot(db, norm), PROFESSOR_SCOPES), true);
  // Nothing changed: nothing written.
  assert.equal(org.syncManaged(gymTrainerSnapshot(db, norm), PROFESSOR_SCOPES), false);
  const prof = users[0];
  assert.equal(perms.can(prof, 'apply', { memberId: 'ana' }, 'plans').ok, true);
  assert.equal(perms.can(prof, 'apply', { memberId: 'ana' }, 'workouts').ok, true);
  assert.equal(perms.can(prof, 'view', { memberId: 'ana' }, 'photos').ok, false);
  assert.equal(perms.can(prof, 'view', { memberId: 'bia' }, 'workouts').ok, false);
  // Ana cancels: the professor loses her on the next sync.
  db.gymStudents.g1[0].status = 'CANCELLED';
  assert.equal(org.syncManaged(gymTrainerSnapshot(db, norm), PROFESSOR_SCOPES), true);
  assert.equal(perms.can(prof, 'view', { memberId: 'ana' }, 'workouts').ok, false);
});

test('a professor removed from the gym loses every student', () => {
  const db = world();
  const org = createOrgStore({ file: null });
  const perms = createPermissions({ org, userById: id => db.users.find(u => u.id === id) || null, isAdmin: noAdmin, flags: () => ({ trainers: true }) });
  org.syncManaged(gymTrainerSnapshot(db, norm), PROFESSOR_SCOPES);
  db.gyms[0].staff = [{ userId: 'man', role: 'manager' }];
  org.syncManaged(gymTrainerSnapshot(db, norm), PROFESSOR_SCOPES);
  assert.equal(perms.can(db.users[0], 'view', { memberId: 'ana' }, 'workouts').ok, false);
});

test('syncManaged leaves trainers and grants it did not make alone', () => {
  const org = createOrgStore({ file: null });
  const own = org.createGym({ name: 'Own studio' });
  org.setStaff(own.id, 'tim', 'trainer', true);
  org.syncManaged({ gyms: [], staff: [], members: [] }, PROFESSOR_SCOPES);
  assert.ok(org.staffOf(own.id, 'tim', 'trainer'));
  assert.equal(org.activeGym(own.id).disabled, false);
});

test('a professor can be invited before having an account, makes it at first access, and gets the role', () => {
  const db = { users: [], gyms: [{ id: 'g1', slug: 'alfa', status: 'active', staff: [], staffInvites: [{ email: 'novo@gym.test', role: 'professor' }] }], gymStudents: {} };
  assert.equal(gymSignupAllowed(db, 'alfa', 'novo@gym.test', norm), true);
  const gyms = claimStaffInvites(db.gyms, { id: 'u9', email: 'Novo@gym.test' }, norm);
  assert.deepEqual(gyms[0].staff, [{ userId: 'u9', role: 'professor' }]);
  assert.deepEqual(gyms[0].staffInvites, []);
});

test('the manager adds and removes professors; professors do not open the panel', () => {
  const db = world();
  const manager = db.users[3], prof = db.users[0];
  assert.equal(canChangeStaff({ actor: manager, gym: db.gyms[0], isAdmin: noAdmin, action: 'add', targetRole: 'professor' }), true);
  assert.equal(canChangeStaff({ actor: manager, gym: db.gyms[0], isAdmin: noAdmin, action: 'add', targetRole: 'manager' }), false);
  assert.equal(canManageGym({ user: prof, gym: db.gyms[0], isAdmin: noAdmin }), false);
  assert.deepEqual(gymsForUser({ user: prof, gyms: db.gyms, isAdmin: noAdmin }), []);
  assert.equal(gymsForUser({ user: manager, gyms: db.gyms, isAdmin: noAdmin }).length, 1);
});
