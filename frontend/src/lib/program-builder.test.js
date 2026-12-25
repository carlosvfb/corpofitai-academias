import { describe, it, expect } from 'vitest'
import { TEMPLATES, fromTemplate, fromPlans, toOps, chunks, problemOf, blankDay, withSets, withReps, setsOf, repsOf, newRoutineId } from './program-builder.js'

const plans = {
  routines: [
    { id: 'r1', name: 'Treino A', ex: [{ id: 'bench', mode: 'reps', sets: 3, reps: 10 }] },
    { id: 'r2', name: 'Treino B', ex: [{ id: 'squat', mode: 'reps', sets: 4, reps: 8 }] },
  ],
  week: { 1: ['r1'], 4: ['r1'], 2: ['r2'] },
}
let n = 0
const ids = () => 'tr_new' + (++n)

describe('program builder', () => {
  it('reads the student plan back as days with their weekdays', () => {
    const days = fromPlans(plans)
    expect(days.map(d => [d.id, d.name, d.days])).toEqual([['r1', 'Treino A', [1, 4]], ['r2', 'Treino B', [2]]])
    expect(days[0].ex[0]).toEqual({ id: 'bench', mode: 'reps', sets: 3, reps: 10 })
  })

  it('starts from a template with names and weekdays but no exercises', () => {
    const days = fromTemplate('abc')
    expect(days.map(d => d.name)).toEqual(['Treino A, Peito e tríceps', 'Treino B, Costas e bíceps', 'Treino C, Pernas e ombros'])
    expect(days.every(d => !d.ex.length && !d.id)).toBe(true)
    expect(TEMPLATES.length).toBeGreaterThan(3)
    expect(blankDay(2).name).toBe('Treino C')
  })

  it('sends nothing for an unchanged plan but the routines themselves', () => {
    const { ops } = toOps(fromPlans(plans), plans)
    expect(ops.map(o => o.op)).toEqual(['routine.put', 'routine.put'])
    expect(ops[0]).toMatchObject({ id: 'r1', routine: { name: 'Treino A' } })
  })

  it('removes deleted days, adds new ones with their own id, and sets only the weekdays that changed', () => {
    const days = fromPlans(plans).filter(d => d.id !== 'r2')
    days.push({ ...blankDay(1), name: 'Treino B, Pernas', days: [2, 5], ex: [{ id: 'squat', sets: 4, reps: 12 }] })
    const { ops, days: out } = toOps(days, plans, ids)
    const nid = out[1].newId
    expect(nid).toMatch(/^tr_new/)
    expect(ops).toEqual([
      { op: 'routine.remove', id: 'r2' },
      { op: 'routine.put', id: 'r1', routine: { name: 'Treino A', ex: [{ id: 'bench', mode: 'reps', sets: 3, reps: 10 }] } },
      { op: 'routine.put', newId: nid, routine: { name: 'Treino B, Pernas', ex: [{ id: 'squat', sets: 4, reps: 12 }] } },
      { op: 'week.set', day: 2, ids: [nid] },
      { op: 'week.set', day: 5, ids: [nid] },
    ])
    // A retry keeps the id it was given, so it never makes a second copy.
    expect(toOps(out, plans, ids).days[1].newId).toBe(nid)
  })

  it('clears a weekday a day was taken off', () => {
    const days = fromPlans(plans).map(d => (d.id === 'r1' ? { ...d, days: [1] } : d))
    expect(toOps(days, plans).ops.filter(o => o.op === 'week.set')).toEqual([{ op: 'week.set', day: 4, ids: [] }])
  })

  it('says what blocks saving', () => {
    expect(problemOf([])).toMatch(/pelo menos um/)
    expect(problemOf([{ name: ' ', days: [], ex: [{ id: 'x' }] }])).toMatch(/nome/)
    expect(problemOf([{ name: 'A', days: [], ex: [] }])).toMatch(/"A" ainda não tem/)
    const five = Array.from({ length: 5 }, (_, i) => ({ name: 'T' + i, days: [1], ex: [{ id: 'x' }] }))
    expect(problemOf(five)).toMatch(/No máximo 4/)
    expect(problemOf(fromPlans(plans))).toBe(null)
  })

  it('keeps sets and reps in range', () => {
    expect(setsOf(withSets({ id: 'x' }, 99))).toBe(10)
    expect(repsOf(withReps({ id: 'x', repsMin: 12, reps: 15 }, 8))).toBe(8)
    expect(withReps({ id: 'x', repsMin: 12, reps: 15 }, 8).repsMin).toBe(8)
    expect(setsOf({})).toBe(3)
  })

  it('splits ops into requests the server takes, in order', () => {
    const ops = Array.from({ length: 45 }, (_, i) => ({ op: 'week.set', day: i % 7, ids: [] }))
    expect(chunks(ops).map(c => c.length)).toEqual([20, 20, 5])
    expect(newRoutineId()).toMatch(/^tr_[0-9a-z]{12}$/)
  })
})
