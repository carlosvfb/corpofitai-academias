import { describe, it, expect } from 'vitest'
import { cleanDown, maintenanceFor, maintenanceText, blockedKinds, alternativesFor, loadMaintenance, reportMachine } from './gym-maintenance.js'

const legPress = { id: 'lp', eq: 'leverage machine', mk: 'leg-press', tg: 'quads', cat: 'strength', mg: 'legs' }
const hack = { id: 'hk', eq: 'leverage machine', mk: 'hack-squat', tg: 'quads', cat: 'strength' }
const squat = { id: 'sq', eq: 'barbell', tg: 'quads', cat: 'strength' }
const otherLp = { id: 'lp2', eq: 'leverage machine', mk: 'leg-press', tg: 'quads', cat: 'strength' }
const curl = { id: 'cu', eq: 'dumbbell', tg: 'biceps', cat: 'strength' }
const brandWith = numbers => ({ kit: { equipment: ['barbell'], machines: ['leg-press', 'hack-squat'], numbers } })
const down = [{ number: '12', name: 'Leg 45', kind: 'leg-press', status: 'MANUTENCAO', eta: '2027-01-05', since: 1 }]

describe('gym maintenance in the app', () => {
  it('keeps only well-formed stopped devices from the server', () => {
    expect(cleanDown([...down, { number: '', kind: 'x' }, null, { number: '3', kind: 'cable', status: 'QUEBRADO' }])).toEqual(down)
    expect(cleanDown('nope')).toEqual([])
  })

  it('says nothing for an exercise whose machine works, and finds the stopped one by type', () => {
    expect(maintenanceFor(curl, brandWith({}), down)).toBe(null)
    expect(maintenanceFor(hack, brandWith({}), down)).toBe(null)
    expect(maintenanceFor(legPress, brandWith({}), down)).toEqual({ key: 'leg-press', stopped: down, working: [], allDown: true })
    expect(maintenanceFor(legPress, brandWith({ 'leg-press': ['13'] }), down)).toEqual({ key: 'leg-press', stopped: down, working: ['13'], allDown: false })
  })

  it('tells the student which machine is stopped, until when, and which one to use instead', () => {
    expect(maintenanceText(maintenanceFor(legPress, brandWith({}), down))).toEqual({ title: 'Máquina 12 (Leg 45) em manutenção', detail: 'Previsão de volta: 05/01. Troque por um exercício que não precisa dela.' })
    expect(maintenanceText(maintenanceFor(legPress, brandWith({ 'leg-press': ['13'] }), down))).toEqual({ title: 'Máquina 12 (Leg 45) em manutenção', detail: 'Use a máquina 13, que está funcionando.' })
    const out = [{ number: '3', name: 'Esteira', kind: 'leg-press', status: 'FORA', eta: '', since: 1 }, { number: '4', name: 'Esteira', kind: 'leg-press', status: 'MANUTENCAO', eta: '', since: 1 }]
    expect(maintenanceText({ key: 'leg-press', stopped: out, working: [], allDown: true }).title).toBe('Máquinas 3 e 4 paradas')
  })

  it('blocks a machine type only when none of that type works', () => {
    expect([...blockedKinds(brandWith({}), down)]).toEqual(['leg-press'])
    expect([...blockedKinds(brandWith({ 'leg-press': ['13'] }), down)]).toEqual([])
  })

  it('suggests up to three exercises for the same muscle that do not need the stopped machine', () => {
    const blocked = blockedKinds(brandWith({}), down)
    const alts = alternativesFor(legPress, [legPress, otherLp, hack, squat, curl], blocked, () => true)
    expect(alts.map(e => e.id)).toEqual(['hk', 'sq'])
    // What the gym does not have is left out too.
    expect(alternativesFor(legPress, [hack, squat], blocked, ex => ex.eq !== 'barbell').map(e => e.id)).toEqual(['hk'])
  })

  it('loads the stopped devices for the gym and keeps the last answer for offline', async () => {
    const store = new Map()
    const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
    const fetch = async url => { expect(url).toBe('/api/academia/manutencao?slug=alfa'); return { ok: true, json: async () => ({ down }) } }
    expect(await loadMaintenance({ slug: 'alfa', fetch, storage })).toEqual(down)
    expect(await loadMaintenance({ slug: 'alfa', fetch: async () => { throw new Error('offline') }, storage })).toEqual(down)
    expect(await loadMaintenance({ slug: '', fetch, storage })).toEqual([])
  })

  it('sends a problem report and says how it went', async () => {
    const calls = []
    const api = async (url, opts) => { calls.push([url, JSON.parse(opts.body)]); return { ok: true } }
    expect(await reportMachine(api, 'alfa', { number: '12', text: ' barulho ' })).toBe('ok')
    expect(calls[0]).toEqual(['/api/academia/aparelho/avisar?gym=alfa', { number: '12', text: 'barulho' }])
    expect(await reportMachine(api, 'alfa', { number: '12', text: '  ' })).toBe('invalid')
    expect(await reportMachine(async () => { throw Object.assign(new Error('x'), { status: 403 }) }, 'alfa', { number: '12', text: 'a' })).toBe('forbidden')
  })
})
