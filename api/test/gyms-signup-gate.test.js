import test from 'node:test';
import assert from 'node:assert/strict';
import { gymSignupAllowed } from '../gyms/signup-gate.js';

const norm = v => (typeof v === 'string' && v.includes('@') ? v.trim().toLowerCase() : null);
const db = {
  gyms: [{ id: 'g1', slug: 'alfa', status: 'active' }, { id: 'g2', slug: 'beta', status: 'paused' }],
  gymStudents: {
    g1: [{ email: 'Ana@Mail.com ', status: 'ACTIVE' }, { email: 'saiu@mail.com', status: 'CANCELLED' }, { email: 'deve@mail.com', status: 'SUSPENDED' }],
    g2: [{ email: 'bia@mail.com', status: 'ACTIVE' }]
  }
};

test('a student of the gym, by the e-mail the reception registered, may make an account', () => {
  assert.equal(gymSignupAllowed(db, 'alfa', 'ana@mail.com', norm), true);
  // a suspended student still gets in to see why; the turnstile is what keeps them out
  assert.equal(gymSignupAllowed(db, 'alfa', 'deve@mail.com', norm), true);
});

test('anyone else is refused: a stranger, a cancelled student, no e-mail, a paused or unknown gym', () => {
  assert.equal(gymSignupAllowed(db, 'alfa', 'estranho@mail.com', norm), false);
  assert.equal(gymSignupAllowed(db, 'alfa', 'saiu@mail.com', norm), false);
  assert.equal(gymSignupAllowed(db, 'alfa', null, norm), false);
  assert.equal(gymSignupAllowed(db, 'beta', 'bia@mail.com', norm), false);
  assert.equal(gymSignupAllowed(db, 'gama', 'ana@mail.com', norm), false);
});

import { studentResetTarget } from '../gyms/signup-gate.js';

test('the manager resets only the account with the student e-mail, never a staff or admin one', () => {
  const data = {
    gyms: [{ id: 'g1', slug: 'alfa', staff: [{ userId: 'u-rec', role: 'reception' }] }],
    gymStudents: { g1: [{ id: 's1', email: 'Ana@Mail.com' }, { id: 's2', email: 'novo@mail.com' }, { id: 's3', email: 'rec@mail.com' }, { id: 's4', email: 'dono@mail.com' }] },
    users: [{ id: 'u-ana', email: 'ana@mail.com' }, { id: 'u-rec', email: 'rec@mail.com' }, { id: 'u-dono', email: 'dono@mail.com' }]
  };
  const args = studentId => ({ db: data, gym: data.gyms[0], studentId, normalizeEmail: norm, isAdmin: u => u.id === 'u-dono' });
  assert.equal(studentResetTarget(args('s1')).user.id, 'u-ana');
  assert.equal(studentResetTarget(args('s2')).code, 'no-account');
  assert.equal(studentResetTarget(args('s3')).code, 'staff-account');
  assert.equal(studentResetTarget(args('s4')).code, 'staff-account');
  assert.equal(studentResetTarget(args('nope')).code, 'not-found');
});
