// Gym apps: the machines the gym's maintenance has stopped (api/gyms/equipment.js publicMaintenance,
// read without signing in from GET /api/academia/manutencao). In a workout, an exercise whose machine
// is stopped says so, with the return date, and offers exercises for the same muscle that do not need
// it; when another machine of that type works, it points to that one instead. A student can also
// report a problem on a machine (POST /api/academia/aparelho/avisar), which lands in the panel.
import { machineKindOf } from './machine-kinds.js'
import { suggestedSubstitutes, relatedSubstitutes } from './exercise-substitutes.js'

const KEY = 'gym_maintenance_v1'
const STATUSES = new Set(['MANUTENCAO', 'FORA'])
const NUMBER_RE = /^[A-Za-z0-9-]{1,8}$/

export function cleanDown(list) {
  if (!Array.isArray(list)) return []
  return list.filter(d => d && typeof d === 'object' && typeof d.number === 'string' && NUMBER_RE.test(d.number) &&
    typeof d.kind === 'string' && d.kind && STATUSES.has(d.status))
    .map(d => ({ number: d.number, name: typeof d.name === 'string' ? d.name : '', kind: d.kind, status: d.status, eta: typeof d.eta === 'string' ? d.eta : '', since: Number(d.since) || 0 }))
}

/** The machine or equipment an exercise is matched by (the same key machine-number.js uses). */
export const machineKeyOf = ex => (ex ? machineKindOf(ex) || ex.eq || '' : '')

/** For an exercise in a gym app: null when its machine works; else the stopped ones of its type and
 *  the numbers of that type still working (from the brand kit, which lists only working ones). */
export function maintenanceFor(ex, brand, down) {
  const key = machineKeyOf(ex)
  if (!key || !down?.length) return null
  const stopped = down.filter(d => d.kind === key)
  if (!stopped.length) return null
  const list = brand?.kit?.numbers?.[key]
  const working = Array.isArray(list) ? list.filter(n => typeof n === 'string' && n) : []
  return { key, stopped, working, allDown: working.length === 0 }
}

const ddmm = iso => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '')
const join = list => (list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} e ${list[list.length - 1]}`)

export function maintenanceText(m) {
  if (!m) return null
  const one = m.stopped.length === 1 ? m.stopped[0] : null
  const title = one
    ? `Máquina ${one.number}${one.name ? ` (${one.name})` : ''} ${one.status === 'FORA' ? 'fora de uso' : 'em manutenção'}`
    : `Máquinas ${join(m.stopped.map(d => d.number))} paradas`
  if (!m.allDown) {
    const use = m.working.length === 1 ? `a máquina ${m.working[0]}, que está funcionando` : `uma das máquinas ${join(m.working)}, que estão funcionando`
    return { title, detail: `Use ${use}.` }
  }
  const etas = m.stopped.map(d => d.eta).filter(Boolean).sort()
  const when = etas.length ? `Previsão de volta: ${ddmm(etas[0])}. ` : ''
  return { title, detail: `${when}Troque por um exercício que não precisa ${m.stopped.length === 1 ? 'dela' : 'delas'}.` }
}

/** The machine types with nothing working: exercises that need one of these cannot be done today. */
export function blockedKinds(brand, down) {
  const out = new Set()
  for (const d of down || []) {
    const list = brand?.kit?.numbers?.[d.kind]
    if (!(Array.isArray(list) && list.length)) out.add(d.kind)
  }
  return out
}

/** Up to three replacements for the same muscle: the reviewed families first, then the closest
 *  type and muscle. Never one that needs a blocked machine, nor one the gym cannot do (`usable`). */
export function alternativesFor(ex, candidates, blocked, usable) {
  if (!ex) return []
  const pool = (candidates || []).filter(c => c && c.id !== ex.id && !blocked.has(machineKeyOf(c)) && usable(c))
  const seen = new Set()
  const out = []
  for (const c of [...suggestedSubstitutes(pool, ex), ...relatedSubstitutes(pool, ex)]) {
    if (seen.has(c.id)) continue
    seen.add(c.id)
    out.push(c)
    if (out.length === 3) break
  }
  return out
}

export function storedMaintenance(storage) {
  try { return cleanDown(JSON.parse(storage?.getItem(KEY) || 'null')?.down) } catch { return [] }
}

/** The stopped machines for the gym, fresh from the server; the last answer when offline. */
export async function loadMaintenance({ slug, fetch, storage }) {
  if (!slug) return []
  try {
    const res = await fetch(`/api/academia/manutencao?slug=${encodeURIComponent(slug)}`, { cache: 'no-store', credentials: 'same-origin' })
    if (!res.ok) return storedMaintenance(storage)
    const down = cleanDown((await res.json())?.down)
    try { storage?.setItem(KEY, JSON.stringify({ down, at: Date.now() })) } catch { /* private mode */ }
    return down
  } catch {
    return storedMaintenance(storage)
  }
}

/** 'ok', 'invalid' (no text), 'forbidden' (not of this gym) or 'error'. */
export async function reportMachine(api, slug, { number, text }) {
  const clean = String(text || '').trim().slice(0, 300)
  if (!slug || !number || !clean) return 'invalid'
  try {
    await api(`/api/academia/aparelho/avisar?gym=${encodeURIComponent(slug)}`, { method: 'POST', body: JSON.stringify({ number, text: clean }) })
    return 'ok'
  } catch (e) {
    return e?.status === 403 ? 'forbidden' : e?.status === 400 ? 'invalid' : 'error'
  }
}
