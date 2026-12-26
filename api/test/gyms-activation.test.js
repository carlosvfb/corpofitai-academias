import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statusAfterPayment, canSetActive, paidFor } from '../gyms/access-control.js';

test('an enrolled student becomes active only by paying the current month', () => {
  assert.equal(statusAfterPayment({ status: 'ENROLLED' }, '2026-12', '2026-12'), 'ACTIVE');
  assert.equal(statusAfterPayment({ status: 'ENROLLED' }, '2026-10', '2026-12'), null);
  assert.equal(statusAfterPayment({ status: 'SUSPENDED' }, '2026-12', '2026-12'), null);
  assert.equal(statusAfterPayment({ status: 'ACTIVE' }, '2026-12', '2026-12'), null);
  assert.equal(statusAfterPayment(null, '2026-12', '2026-12'), null);
});

test('staff can set active by hand only when the month is already paid', () => {
  const pays = [{ studentId: 'a1', period: '2026-12' }, { studentId: 'a2', period: '2026-11' }];
  assert.equal(canSetActive(pays, 'a1', '2026-12'), true);
  assert.equal(canSetActive(pays, 'a2', '2026-12'), false);
  assert.equal(paidFor(undefined, 'a1', '2026-12'), false);
});
