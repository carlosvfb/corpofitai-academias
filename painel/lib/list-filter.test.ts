import { test } from 'node:test'
import assert from 'node:assert/strict'
import { teamRows, filterTeam, filterPlans, EMPTY_TEAM_FILTERS, EMPTY_PLAN_FILTERS } from './list-filter.ts'

const staff = [{ userId: 'u1', name: 'Zé Gerente', role: 'manager' }, { userId: 'u2', name: 'ângela', role: 'reception' }, { userId: 'u3', name: 'Bruno', role: 'professor' }]
const invites = [{ email: 'novo.prof@x.com', role: 'professor' }]

test('the team is one list: people by name, then invites, each with its key', () => {
  const rows = teamRows(staff, invites)
  assert.deepEqual(rows.map(r => r.key), ['u:u2', 'u:u3', 'u:u1', 'i:novo.prof@x.com'])
  assert.equal(rows[3].label, 'novo.prof@x.com')
  assert.equal(rows[3].invite?.email, 'novo.prof@x.com')
})

test('the team filters by search, role and member or invite', () => {
  const rows = teamRows(staff, invites)
  const run = (f: object) => filterTeam(rows, { ...EMPTY_TEAM_FILTERS, ...f }).map(r => r.key)
  assert.deepEqual(run({ query: 'angela' }), ['u:u2'])
  assert.deepEqual(run({ query: 'NOVO' }), ['i:novo.prof@x.com'])
  assert.deepEqual(run({ role: 'professor' }), ['u:u3', 'i:novo.prof@x.com'])
  assert.deepEqual(run({ kind: 'member' }), ['u:u2', 'u:u3', 'u:u1'])
  assert.deepEqual(run({ kind: 'invite', role: 'manager' }), [])
})

test('plans filter by name and active or paused, and sort by name or price', () => {
  const plans = [
    { id: 'a', name: 'Anual', priceCents: 9000, active: true },
    { id: 'm', name: 'mensal', priceCents: 12000, active: true },
    { id: 'e', name: 'Estudante', priceCents: 7000, active: false }
  ]
  const run = (f: object) => filterPlans(plans, { ...EMPTY_PLAN_FILTERS, ...f }).map(p => p.id)
  assert.deepEqual(run({}), ['a', 'e', 'm'])
  assert.deepEqual(run({ query: 'MENS' }), ['m'])
  assert.deepEqual(run({ status: 'active' }), ['a', 'm'])
  assert.deepEqual(run({ status: 'paused' }), ['e'])
  assert.deepEqual(run({ sort: 'cheap' }), ['e', 'a', 'm'])
  assert.deepEqual(run({ sort: 'expensive' }), ['m', 'a', 'e'])
})
