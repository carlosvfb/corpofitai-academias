import { describe, it, expect } from 'vitest'
import { machineNumbersOf, machineNumberLabel } from './machine-number.js'

const brand = { kit: { equipment: ['cable', 'bench'], machines: ['leg-press'], numbers: { 'leg-press': ['34', '35'], cable: ['12'] } } }

describe('machine numbers from the gym', () => {
  it('finds the number by the machine the exercise needs', () => {
    expect(machineNumbersOf({ eq: 'leverage machine', mk: 'leg-press' }, brand)).toEqual(['34', '35'])
  })
  it('finds the number by the equipment for cables and benches', () => {
    expect(machineNumbersOf({ eq: 'cable' }, brand)).toEqual(['12'])
  })
  it('has no number without a gym, without numbers, or for free weights', () => {
    expect(machineNumbersOf({ eq: 'cable' }, null)).toEqual([])
    expect(machineNumbersOf({ eq: 'cable' }, { kit: { equipment: ['cable'] } })).toEqual([])
    expect(machineNumbersOf({ eq: 'dumbbell' }, brand)).toEqual([])
    expect(machineNumbersOf(null, brand)).toEqual([])
  })
  it('reads as one machine or several', () => {
    expect(machineNumberLabel(['34'])).toBe('Máquina 34')
    expect(machineNumberLabel(['34', '35'])).toBe('Máquinas 34 ou 35')
    expect(machineNumberLabel([])).toBe('')
  })
  it('adds the name the gym gave each number', () => {
    expect(machineNumberLabel(['3', '4'], { 3: 'Leg press 45°', 4: 'Leg press horizontal' })).toBe('Máquinas 3 (Leg press 45°) ou 4 (Leg press horizontal)')
    expect(machineNumberLabel(['3', '4'], { 3: 'Leg press 45°' })).toBe('Máquinas 3 (Leg press 45°) ou 4')
  })
})
