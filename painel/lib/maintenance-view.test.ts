import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterDevices, maintenanceCounts, etaInfo, sinceLabel, EMPTY_DEVICE_FILTERS } from './maintenance-view.ts'
import type { Equipment } from './types.ts'

const dev = (id: string, over: Partial<Equipment> = {}): Equipment => ({ id, name: id, status: 'OK', ...over })
const list: Equipment[] = [
  dev('Leg press 45', { number: '12', kind: 'leg-press', status: 'MANUTENCAO', statusAt: 10 }),
  dev('Esteira', { number: '3', kind: 'treadmill', status: 'FORA', statusAt: 20 }),
  dev('Cross over', { number: '7', kind: 'cable' }),
  dev('Banco', {})
]

test('stopped devices come first (newest stop first), then the working ones by number', () => {
  assert.deepEqual(filterDevices(list, EMPTY_DEVICE_FILTERS).map(d => d.name), ['Esteira', 'Leg press 45', 'Cross over', 'Banco'])
})

test('filters by number or name, by status (stopped = maintenance or out) and by type', () => {
  const run = (f: object) => filterDevices(list, { ...EMPTY_DEVICE_FILTERS, ...f }).map(d => d.name)
  assert.deepEqual(run({ query: '12' }), ['Leg press 45'])
  assert.deepEqual(run({ query: 'ESTEIRA' }), ['Esteira'])
  assert.deepEqual(run({ status: 'down' }), ['Esteira', 'Leg press 45'])
  assert.deepEqual(run({ status: 'OK' }), ['Cross over', 'Banco'])
  assert.deepEqual(run({ kind: 'cable' }), ['Cross over'])
})

test('counts by status and open reports', () => {
  assert.deepEqual(maintenanceCounts(list, [{ status: 'open' }, { status: 'resolved' }]), { ok: 2, maintenance: 1, out: 1, reports: 1 })
})

test('the return date says when, and says late once it has passed', () => {
  assert.deepEqual(etaInfo('2027-01-05', '2027-01-03'), { label: 'Previsão: 05/01/2027', late: false })
  assert.deepEqual(etaInfo('2027-01-05', '2027-01-05'), { label: 'Previsão: hoje', late: false })
  assert.deepEqual(etaInfo('2027-01-05', '2027-01-07'), { label: 'Previsão vencida: 05/01/2027', late: true })
  assert.equal(etaInfo('', '2027-01-07'), null)
})

test('how long a device has been stopped, in plain words', () => {
  const day = 24 * 3600 * 1000
  assert.equal(sinceLabel(0, 5 * day), '')
  assert.equal(sinceLabel(5 * day, 5 * day + 3600 * 1000), 'parado desde hoje')
  assert.equal(sinceLabel(5 * day, 6 * day + 1000), 'parado há 1 dia')
  assert.equal(sinceLabel(5 * day, 9 * day + 1000), 'parado há 4 dias')
})
