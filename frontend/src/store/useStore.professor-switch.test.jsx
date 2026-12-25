// @vitest-environment happy-dom

/* One phone, two accounts: a gym's professor signs out and a student signs in. The config's session
   part (config.trainers, which puts the gym app in professor mode) belonged to the professor, so it
   goes at once and the config is asked again for the student. */
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/api.js', () => ({ api: vi.fn(), setRemoteAuth: vi.fn() }))
vi.mock('./useUI.js', () => ({ useUI: { getState: () => ({ toast: vi.fn(), stopRest: vi.fn(), abandonWork: vi.fn() }) } }))

import { api } from '../lib/api.js'
import { useStore } from './useStore.js'
import { professorMode } from '../lib/professor-mode.js'

afterEach(() => { vi.clearAllMocks(); useStore.setState({ user: null, config: null }); localStorage.clear() })

describe('switching accounts on one phone', () => {
  it('a student signing in after a professor never keeps the professor mode', async () => {
    api.mockResolvedValue({ coach: null, trainers: { on: true, roles: { trainer: false, lead: false }, gymProfessor: false } })
    useStore.setState({ user: { id: 'prof', name: 'Prof' }, config: { coach: null, trainers: { on: true, roles: { trainer: true, lead: false }, gymProfessor: true } } })
    expect(professorMode(useStore.getState().config, true)).toBe(true)
    useStore.getState().setUser({ id: 'aluno', name: 'Aluno' })
    // At once, before the server answers: no professor screens for the student.
    expect(professorMode(useStore.getState().config, true)).toBe(false)
    expect(api).toHaveBeenCalledWith('/api/config')
    await vi.waitFor(() => expect(useStore.getState().config.trainers.gymProfessor).toBe(false))
  })

  it('the same account coming back keeps its config and asks nothing', () => {
    const config = { coach: null, trainers: { on: true, roles: { trainer: true, lead: false }, gymProfessor: true } }
    useStore.setState({ user: { id: 'prof', name: 'Prof' }, config })
    useStore.getState().setUser({ id: 'prof', name: 'Prof' })
    expect(useStore.getState().config.trainers.gymProfessor).toBe(true)
    expect(api).not.toHaveBeenCalledWith('/api/config')
  })
})
