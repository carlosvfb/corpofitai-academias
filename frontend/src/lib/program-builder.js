// The professor's program builder (gym apps): a student's whole training week as days ("Treino A,
// Peito e tríceps" on Monday and Thursday...), each with its exercises, sets and reps. These are
// the pure parts: the starting templates, the days read back from a student's plan, and the
// trainer ops that turn an edited set of days into the student's routines and week
// (api/trainers/ops.js). The student then trains it alone, like a plan the Coach wrote.

/** Ops per request on the server (api/trainers/ops.js MAX_OPS). */
export const OPS_PER_CALL = 20
/** Routines one weekday may hold (api/trainers/ops.js week.set). */
export const PER_DAY = 4
const SETS = [1, 10]
const REPS = [1, 50]

// Ready splits a professor starts from: names and weekdays (0 Sunday … 6 Saturday), no exercises.
export const TEMPLATES = [
  { id: 'ab', label: 'AB', days: [['Treino A, Superior', [1, 4]], ['Treino B, Inferior', [2, 5]]] },
  { id: 'abc', label: 'ABC', days: [['Treino A, Peito e tríceps', [1, 4]], ['Treino B, Costas e bíceps', [2, 5]], ['Treino C, Pernas e ombros', [3, 6]]] },
  { id: 'abcd', label: 'ABCD', days: [['Treino A, Peito e tríceps', [1]], ['Treino B, Costas e bíceps', [2]], ['Treino C, Pernas', [4]], ['Treino D, Ombros e abdômen', [5]]] },
  { id: 'abcde', label: 'ABCDE', days: [['Treino A, Peito', [1]], ['Treino B, Costas', [2]], ['Treino C, Pernas', [3]], ['Treino D, Ombros', [4]], ['Treino E, Braços', [5]]] },
  { id: 'full', label: 'Corpo todo', days: [['Treino corpo todo', [1, 3, 5]]] },
]

let seq = 0
const key = () => 'k' + (++seq) + Math.random().toString(36).slice(2, 7)

/** A fresh routine id the server accepts (ops.js idOk), so the week can point at it in one batch. */
export const newRoutineId = (rand = Math.random) => 'tr_' + Array.from({ length: 12 }, () => '0123456789abcdefghijklmnopqrstuvwxyz'[Math.floor(rand() * 36)]).join('')

const clamp = (v, [lo, hi], dflt) => { const n = Math.round(Number(v)); return Number.isFinite(n) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, n)) : dflt }
const sortDays = days => [...new Set(days.map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b)

/** Days for a template: new routines, no exercises yet. */
export function fromTemplate(id) {
  const tpl = TEMPLATES.find(x => x.id === id)
  return tpl ? tpl.days.map(([name, days]) => ({ key: key(), name, days: sortDays(days), ex: [] })) : []
}

/** An empty day for the professor to name: Treino A, B, C... */
export const blankDay = n => ({ key: key(), name: 'Treino ' + String.fromCharCode(65 + (n % 26)), days: [], ex: [] })

/** The student's routines as builder days, each with the weekdays it is on. */
export function fromPlans(plans) {
  const routines = Array.isArray(plans?.routines) ? plans.routines : []
  const week = plans?.week && typeof plans.week === 'object' ? plans.week : {}
  return routines.filter(r => r && r.id != null).map(r => ({
    key: key(), id: r.id, name: r.name || '',
    days: sortDays(Object.entries(week).filter(([, v]) => [].concat(v || []).includes(r.id)).map(([d]) => d)),
    ex: (Array.isArray(r.ex) ? r.ex : []).map(slot => ({ ...slot })),
  }))
}

/** A slot's sets and reps for the editor; time and distance exercises keep their own fields. */
export const setsOf = slot => clamp(slot?.sets, SETS, 3)
export const repsOf = slot => clamp(slot?.reps, REPS, 10)
export const withSets = (slot, n) => ({ ...slot, sets: clamp(n, SETS, 3) })
export function withReps(slot, n) {
  const reps = clamp(n, REPS, 10)
  const out = { ...slot, reps }
  if (out.repsMin > reps) out.repsMin = reps
  return out
}

/** What blocks saving, in words for the professor; null when the days can go out. */
export function problemOf(days) {
  if (!days.length) return 'Monte pelo menos um dia de treino.'
  if (days.some(d => !String(d.name || '').trim())) return 'Dê um nome a cada dia de treino.'
  const noEx = days.find(d => !d.ex.length)
  if (noEx) return `"${noEx.name}" ainda não tem exercícios.`
  for (let wd = 0; wd <= 6; wd++) if (days.filter(d => d.days.includes(wd)).length > PER_DAY) return `No máximo ${PER_DAY} treinos no mesmo dia da semana.`
  return null
}

/**
 * The ops that make the student's plan match the days: routines taken out, every day put (an
 * existing one by its id, a new one with a fresh id), then each weekday that changed. In that
 * order, so a weekday never points at a routine that is not there yet. Returns the ops and the
 * days with their new ids, so a retry reuses them instead of making copies.
 */
export function toOps(days, plans, makeId = newRoutineId) {
  const had = (Array.isArray(plans?.routines) ? plans.routines : []).filter(r => r && r.id != null)
  const keep = new Set(days.filter(d => d.id != null).map(d => String(d.id)))
  const ops = had.filter(r => !keep.has(String(r.id))).map(r => ({ op: 'routine.remove', id: r.id }))
  const removed = new Set(ops.map(o => String(o.id)))
  const out = days.map(d => (d.id != null || d.newId ? d : { ...d, newId: makeId() }))
  for (const d of out) {
    const routine = { name: String(d.name).trim().slice(0, 80), ex: d.ex.map(slot => ({ ...slot })) }
    ops.push(d.id != null ? { op: 'routine.put', id: d.id, routine } : { op: 'routine.put', newId: d.newId, routine })
  }
  const week = plans?.week && typeof plans.week === 'object' ? plans.week : {}
  for (let wd = 0; wd <= 6; wd++) {
    const want = out.filter(d => d.days.includes(wd)).map(d => d.id ?? d.newId)
    // What is there now, less the routines this save takes out (routine.remove clears those).
    const now = [].concat(week[wd] ?? week[String(wd)] ?? []).filter(id => !removed.has(String(id)))
    if (want.length === now.length && want.every((id, i) => String(id) === String(now[i]))) continue
    ops.push({ op: 'week.set', day: wd, ids: want })
  }
  return { ops, days: out }
}

/** The ops in requests of at most OPS_PER_CALL, keeping their order. */
export function chunks(ops, n = OPS_PER_CALL) {
  const out = []
  for (let i = 0; i < ops.length; i += n) out.push(ops.slice(i, i + n))
  return out
}
