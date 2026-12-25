// @vitest-environment happy-dom
// The professor's program builder: a template becomes named days on their weekdays, exercises go
// in, and saving sends the whole week as trainer ops; editing a student's plan can take a day out.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const m = vi.hoisted(() => ({ sendOps: null, picked: null, toasts: [] }))
vi.mock('../store/useStore.js', () => {
  const st = () => ({ S: { routines: [], workouts: [] } })
  const useStore = sel => (sel ? sel(st()) : st())
  useStore.getState = st
  return { useStore }
})
vi.mock('../store/useUI.js', () => {
  const st = () => ({ toast: msg => m.toasts.push(msg) })
  const useUI = sel => (sel ? sel(st()) : st())
  useUI.getState = st
  return { useUI }
})
vi.mock('../lib/history.js', () => ({ pickedExerciseConfig: () => ({ mode: 'reps', sets: 3, reps: 10 }) }))
vi.mock('../lib/trainer-api.js', async orig => ({ ...(await orig()), sendOps: (...a) => m.sendOps(...a), getMember: () => Promise.resolve(null) }))
vi.mock('../sheets.jsx', () => ({
  exercisePicker: onPick => { m.picked = onPick; return { close: () => {} } },
  confirmSheet: ({ onConfirm }) => onConfirm(),
}))

import ProgramBuilder from './ProgramBuilder.jsx'
import { CATALOGUE } from '../lib/exercises.js'

const member = { id: 'u_ana', name: 'Ana Souza' }
let root, host
const mount = async el => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); await act(async () => root.render(el)) }
const btn = re => [...host.querySelectorAll('button')].filter(b => re.test(b.textContent))
const click = async b => act(async () => { b.click() })

describe('ProgramBuilder', () => {
  beforeEach(() => { m.sendOps = vi.fn(() => Promise.resolve({ applied: 3, suggested: 0 })); m.picked = null; m.toasts = [] })
  afterEach(() => { act(() => root.unmount()); host.remove() })

  it('starts from a template, takes exercises and saves the whole week', async () => {
    const close = vi.fn(), done = vi.fn()
    await mount(<ProgramBuilder member={member} plans={{ routines: [], week: {} }} close={close} done={done} />)
    expect(host.textContent).toContain('Montar treino para Ana')
    await click(btn(/^AB$/)[0])
    expect([...host.querySelectorAll('input')].map(i => i.value)).toEqual(['Treino A, Superior', 'Treino B, Inferior'])
    expect(btn(/Salvar treino/)[0].disabled).toBe(true)
    for (const b of btn(/Adicionar exercício/)) { await click(b); await act(async () => m.picked(CATALOGUE[0], true)) }
    const save = btn(/Salvar treino/)[0]
    expect(save.disabled).toBe(false)
    await click(save)
    expect(done).toHaveBeenCalled()
    expect(close).toHaveBeenCalled()
    const [memberId, ops] = m.sendOps.mock.calls[0]
    expect(memberId).toBe('u_ana')
    expect(ops.filter(o => o.op === 'routine.put').map(o => o.routine.name)).toEqual(['Treino A, Superior', 'Treino B, Inferior'])
    expect(ops.filter(o => o.op === 'week.set').map(o => o.day)).toEqual([1, 2, 4, 5])
  })

  it('refuses an exercise the professor made, which the student does not have', async () => {
    await mount(<ProgramBuilder member={member} plans={{ routines: [], week: {} }} close={() => {}} />)
    await click(btn(/Em branco/)[0])
    await click(btn(/Adicionar exercício/)[0])
    await act(async () => m.picked({ id: 'cx_mine', name: 'Meu exercício' }, true))
    expect(m.toasts.at(-1)).toMatch(/biblioteca/)
    expect(host.textContent).toContain('Nenhum exercício ainda.')
  })

  it('edits the student plan and deletes a day', async () => {
    const plans = { routines: [{ id: 'r1', name: 'Treino A', ex: [{ id: CATALOGUE[0].id, sets: 3, reps: 10 }] }, { id: 'r2', name: 'Treino B', ex: [{ id: CATALOGUE[1].id, sets: 3, reps: 10 }] }], week: { 1: ['r1'], 2: ['r2'] } }
    await mount(<ProgramBuilder member={member} plans={plans} close={() => {}} done={() => {}} />)
    expect(host.textContent).toContain('Treino de Ana')
    await click(btn(/Excluir dia/)[1])
    await click(btn(/Salvar treino/)[0])
    const ops = m.sendOps.mock.calls[0][1]
    expect(ops[0]).toEqual({ op: 'routine.remove', id: 'r2' })
    expect(ops.some(o => o.op === 'routine.put' && o.id === 'r1')).toBe(true)
  })
})
