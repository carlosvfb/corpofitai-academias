// The gym's kit (api/gyms/kit.js): the list the panel shows matches the app's catalogue ids, and in
// a gym app it filters the exercises for everyone, without a profile of their own.
import { describe, it, expect, afterEach } from 'vitest'
import { KIT_EQUIPMENT, KIT_MACHINES, cleanKit } from '../../../api/gyms/kit.js'
import { ALL_EQUIPMENT, activeProfile, exAvailable, gymKitProfile } from './equipment.js'
import { KIND_IDS, MACHINE_EQ, machineKindOf } from './machine-kinds.js'
import { EXDB } from './exercises-data.js'
import { setAppBrand } from './app-brand.js'
import { readStoredBrand, BRAND_KEY } from './gym-brand.js'

const S = { equipProfiles: [], activeEquipId: null, equipFilterOn: false }
const byEq = eq => EXDB.find(e => e.eq === eq && !machineKindOf(e) && !/bench|incline|decline|pull-up|chin/i.test(e.n))
const legPress = EXDB.find(e => machineKindOf(e) === 'leg-press')
const latPulldown = EXDB.find(e => machineKindOf(e) === 'lat-pulldown')

afterEach(() => setAppBrand(null))

describe('the gym kit list', () => {
  it('names every equipment value the app can filter by, except body weight and the generic machines', () => {
    const wanted = ALL_EQUIPMENT.filter(e => e !== 'body weight' && !MACHINE_EQ.includes(e))
    expect(KIT_EQUIPMENT.map(e => e.id).sort()).toEqual([...wanted].sort())
  })
  it('names every machine kind', () => {
    expect(KIT_MACHINES.map(m => m.id).sort()).toEqual([...KIND_IDS].sort())
  })
  it('cleans what the panel sends to known ids', () => {
    expect(cleanKit({ equipment: ['cable', 'x'], machines: ['smith', 'y'] })).toEqual({ equipment: ['cable'], machines: ['smith'] })
  })
})

describe('the gym kit in the app', () => {
  it('filters nothing when the gym ticked nothing', () => {
    setAppBrand({ slug: 'demo-fit', name: 'Demo Fit', kit: null })
    expect(gymKitProfile()).toBe(null)
    expect(exAvailable(S, legPress)).toBe(true)
  })

  it('hides what the gym does not have and keeps what it has', () => {
    setAppBrand({ slug: 'demo-fit', name: 'Demo Fit', kit: { equipment: ['dumbbell'], machines: ['leg-press'] } })
    expect(activeProfile(S).name).toBe('Demo Fit')
    expect(exAvailable(S, legPress)).toBe(true)
    expect(exAvailable(S, latPulldown)).toBe(false)
    expect(exAvailable(S, byEq('dumbbell'))).toBe(true)
    expect(exAvailable(S, byEq('kettlebell'))).toBe(false)
    expect(exAvailable(S, byEq('body weight'))).toBe(true)
  })

  it('lets a profile the user picked win over the gym kit', () => {
    setAppBrand({ slug: 'demo-fit', name: 'Demo Fit', kit: { equipment: ['dumbbell'], machines: [] } })
    const own = { id: 'p1', name: 'Casa', equipment: ['kettlebell'], accV: 3 }
    const mine = { ...S, equipFilterOn: true, activeEquipId: 'p1', equipProfiles: [own] }
    expect(exAvailable(mine, byEq('kettlebell'))).toBe(true)
    expect(exAvailable(mine, byEq('dumbbell'))).toBe(false)
  })

  it('keeps the kit from the stored brand, and drops junk', () => {
    const store = new Map()
    const storage = { getItem: k => store.get(k) ?? null }
    store.set(BRAND_KEY, JSON.stringify({ slug: 'demo-fit', name: 'Demo Fit', kit: { equipment: ['dumbbell', '<script>', 5], machines: ['leg-press'] } }))
    expect(readStoredBrand(storage).kit).toEqual({ equipment: ['dumbbell'], machines: ['leg-press'] })
    store.set(BRAND_KEY, JSON.stringify({ slug: 'demo-fit', name: 'Demo Fit', kit: { equipment: [], machines: [] } }))
    expect(readStoredBrand(storage).kit).toBe(null)
  })
})
