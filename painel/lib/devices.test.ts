import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sortDevices, deviceLabels, kindLabel } from './devices.ts'

const list = [
  { id: 'a', name: 'Bebedouro', status: 'OK' },
  { id: 'b', name: 'Leg press', number: '10', kind: 'leg-press', status: 'OK' },
  { id: 'c', name: 'Supino', number: '2', status: 'FORA' }
]

test('numbered devices come first, in number order, then the rest by name', () => {
  assert.deepEqual(sortDevices(list).map(e => e.id), ['c', 'b', 'a'])
})

test('labels come one per numbered device, with its own name', () => {
  assert.deepEqual(deviceLabels(list), [{ number: '2', label: 'Supino' }, { number: '10', label: 'Leg press' }])
  assert.equal(kindLabel([{ id: 'leg-press', label: 'Leg press', group: 'pernas' }], 'leg-press'), 'Leg press')
  assert.equal(kindLabel([], undefined), '')
})
