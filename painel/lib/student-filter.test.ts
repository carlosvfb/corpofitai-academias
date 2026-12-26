import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterStudents, paginate, EMPTY_FILTERS, PAGE_SIZE, type Filters } from './student-filter.ts'
import type { Student } from './types.ts'

const st = (id: string, over: Partial<Student> = {}): Student => ({ id, name: id, email: `${id}@x.com`, status: 'ACTIVE', ...over })
const list: Student[] = [
  st('Bruna', { cpf: '52998224725', phone: '(61) 99999-0001', planName: 'Mensal', paidThisMonth: true, createdAt: 3 }),
  st('ana', { status: 'ENROLLED', planName: 'Anual', createdAt: 5 }),
  st('Ângela', { status: 'CANCELLED', planName: 'Mensal', createdAt: 1 }),
  st('Carlos', { status: 'SUSPENDED', email: 'carlos@corpo.fit', createdAt: 4 })
]
const debit = new Map<string, string>([['Bruna', 'authorized'], ['ana', 'pending']])
const run = (f: Partial<Filters>) => filterStudents(list, { ...EMPTY_FILTERS, ...f }, id => debit.get(id) || '').map(s => s.id)

test('sorts by name ignoring case and accents, or newest first', () => {
  assert.deepEqual(run({}), ['ana', 'Ângela', 'Bruna', 'Carlos'])
  assert.deepEqual(run({ sort: 'recent' }), ['ana', 'Carlos', 'Bruna', 'Ângela'])
})

test('searches name without accents, e-mail, CPF and phone digits', () => {
  assert.deepEqual(run({ query: 'angela' }), ['Ângela'])
  assert.deepEqual(run({ query: 'CORPO.FIT' }), ['Carlos'])
  assert.deepEqual(run({ query: '529.982' }), ['Bruna'])
  assert.deepEqual(run({ query: '999990001' }), ['Bruna'])
  assert.deepEqual(run({ query: 'zzz' }), [])
})

test('filters by status, month payment, plan and card debit, all together', () => {
  assert.deepEqual(run({ status: 'ACTIVE' }), ['Bruna'])
  assert.deepEqual(run({ status: 'current' }), ['ana', 'Bruna', 'Carlos'], 'every status but cancelled')
  assert.deepEqual(run({ payment: 'paid' }), ['Bruna'])
  assert.deepEqual(run({ payment: 'open', status: 'current' }), ['ana', 'Carlos'])
  assert.deepEqual(run({ plan: 'Mensal' }), ['Ângela', 'Bruna'])
  assert.deepEqual(run({ plan: '__none' }), ['Carlos'])
  assert.deepEqual(run({ debit: 'authorized' }), ['Bruna'])
  assert.deepEqual(run({ debit: 'none' }), ['Ângela', 'Carlos'])
  assert.deepEqual(run({ plan: 'Mensal', status: 'current' }), ['Bruna'])
})

test('pages of 30, clamping a page past the end', () => {
  assert.equal(PAGE_SIZE, 30)
  const items = Array.from({ length: 65 }, (_, i) => i)
  assert.deepEqual(paginate(items, 1), { items: items.slice(0, 30), page: 1, pages: 3, from: 1, to: 30, total: 65 })
  assert.deepEqual(paginate(items, 3), { items: items.slice(60), page: 3, pages: 3, from: 61, to: 65, total: 65 })
  assert.equal(paginate(items, 9).page, 3)
  assert.equal(paginate(items, 0).page, 1)
  assert.deepEqual(paginate([], 2), { items: [], page: 1, pages: 1, from: 0, to: 0, total: 0 })
})

test('the month list searches by name and filters by paid, open and payment method', async () => {
  const { filterPeriodRows } = await import('./student-filter.ts')
  const pay = (method: string) => ({ id: 'p', studentId: 'x', amountCents: 100, method, period: '2026-12', paidOn: '2026-12-02' })
  const rows = [
    { studentId: 'b', name: 'Bruna', paid: true, payment: pay('PIX') },
    { studentId: 'a', name: 'Ângela', paid: false, payment: null },
    { studentId: 'c', name: 'carlos', paid: true, payment: pay('CARD') }
  ]
  const run = (f: object) => filterPeriodRows(rows, { query: '', paid: '', method: '', ...f }).map(r => r.studentId)
  assert.deepEqual(run({}), ['a', 'b', 'c'])
  assert.deepEqual(run({ query: 'angela' }), ['a'])
  assert.deepEqual(run({ paid: 'open' }), ['a'])
  assert.deepEqual(run({ paid: 'paid' }), ['b', 'c'])
  assert.deepEqual(run({ method: 'CARD' }), ['c'])
})
