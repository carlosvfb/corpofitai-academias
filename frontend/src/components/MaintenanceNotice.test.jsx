// @vitest-environment happy-dom
// Gym apps: an exercise whose machine is stopped says so in the workout, and swaps in one tap.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const m = vi.hoisted(() => ({ down: [], brand: null, exercises: [] }))
vi.mock('../lib/use-gym-maintenance.js', () => ({ useGymMaintenance: () => m.down, refreshGymMaintenance: () => {} }))
vi.mock('../lib/app-brand.js', () => ({ appBrand: () => m.brand }))
vi.mock('../lib/exercises.js', () => ({ allExercises: () => m.exercises }))
vi.mock('../lib/equipment.js', () => ({ exAvailable: () => true }))
vi.mock('../lib/format.js', () => ({ exerciseNameText: ex => ex.name }))
vi.mock('../store/useStore.js', () => {
  const st = { S: {} }
  const useStore = sel => (sel ? sel(st) : st)
  useStore.getState = () => st
  return { useStore }
})

import MaintenanceNotice from './MaintenanceNotice.jsx'

const legPress = { id: 'lp', name: 'Leg press', eq: 'leverage machine', mk: 'leg-press', tg: 'quads', cat: 'strength' }
const squat = { id: 'sq', name: 'Agachamento livre', eq: 'barbell', tg: 'quads', cat: 'strength' }
const down = [{ number: '12', name: 'Leg 45', kind: 'leg-press', status: 'MANUTENCAO', eta: '2027-01-05', since: 1 }]

let root, host
const mount = async el => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); await act(async () => root.render(el)) }
afterEach(async () => { await act(async () => root?.unmount()); host?.remove(); root = null })

describe('MaintenanceNotice', () => {
  it('stays out of the way while the machine works', async () => {
    m.down = []; m.brand = { kit: { numbers: { 'leg-press': ['12'] } } }
    await mount(<MaintenanceNotice ex={legPress} onSwapTo={() => {}} />)
    expect(host.textContent).toBe('')
  })

  it('says the machine is stopped, until when, and swaps to an exercise that does without it', async () => {
    m.down = down; m.brand = { kit: { numbers: {} } }; m.exercises = [legPress, squat]
    const onSwapTo = vi.fn()
    await mount(<MaintenanceNotice ex={legPress} onSwapTo={onSwapTo} onSwapPick={() => {}} />)
    expect(host.textContent).toContain('Máquina 12 (Leg 45) em manutenção')
    expect(host.textContent).toContain('Previsão de volta: 05/01')
    const swap = [...host.querySelectorAll('button')].find(b => b.textContent.includes('Agachamento livre'))
    await act(async () => { swap.click() })
    expect(onSwapTo).toHaveBeenCalledWith('sq')
  })

  it('points to the working machine of the same type, with no swap offered', async () => {
    m.down = down; m.brand = { kit: { numbers: { 'leg-press': ['13'] } } }
    await mount(<MaintenanceNotice ex={legPress} onSwapTo={() => {}} />)
    expect(host.textContent).toContain('Use a máquina 13')
    expect(host.querySelectorAll('button').length).toBe(0)
  })
})
