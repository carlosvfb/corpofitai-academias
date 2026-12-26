import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseNumberList, autoNumber, repeatedNumbers, labelsOf, isNumberable, type NumberableItem } from './machine-numbers.ts'

const lp: NumberableItem = { id: 'leg-press', label: 'Leg press', group: 'pernas', field: 'machines' }
const ext: NumberableItem = { id: 'leg-extension', label: 'Cadeira extensora', group: 'pernas', field: 'machines' }
const cable: NumberableItem = { id: 'cable', label: 'Polia (cross over)', group: 'polias', field: 'equipment' }
const db: NumberableItem = { id: 'dumbbell', label: 'Halteres', group: 'livres', field: 'equipment' }

test('the typed list is split on commas or spaces, cleaned and sorted by number', () => {
  assert.deepEqual(parseNumberList('35, 34 ;34  10 <x>'), ['10', '34', '35'])
  assert.deepEqual(parseNumberList(''), [])
})

test('auto numbering gives the next free number to each item without one', () => {
  assert.deepEqual(autoNumber([lp, ext, cable], { 'leg-press': ['7'] }), { 'leg-press': ['7'], 'leg-extension': ['8'], cable: ['9'] })
  assert.deepEqual(autoNumber([lp], {}), { 'leg-press': ['1'] })
})

test('labels come one per number, in number order, and only machines, cables, benches and cardio get numbers', () => {
  assert.deepEqual(labelsOf([lp, cable], { 'leg-press': ['34', '35'], cable: ['12'] }).map(l => l.number), ['12', '34', '35'])
  assert.deepEqual(labelsOf([lp], { 'leg-press': ['3', '4'] }, { 3: 'Leg press 45°' }).map(l => l.label), ['Leg press 45°', 'Leg press'])
  assert.deepEqual(repeatedNumbers({ a: ['3'], b: ['3', '4'] }), ['3'])
  assert.equal(isNumberable(cable), true)
  assert.equal(isNumberable(db), false)
})
