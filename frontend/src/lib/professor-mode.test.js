import { describe, it, expect } from 'vitest'
import { professorMode, PROFESSOR_TABS } from './professor-mode.js'

describe('professorMode', () => {
  it('is on only in a gym app, with trainers on and the server saying so', () => {
    expect(professorMode({ trainers: { on: true, gymProfessor: true } }, true)).toBe(true)
    expect(professorMode({ trainers: { on: true, gymProfessor: true } }, false)).toBe(false)
    expect(professorMode({ trainers: { on: true, gymProfessor: false } }, true)).toBe(false)
    expect(professorMode({ trainers: { on: false, gymProfessor: true } }, true)).toBe(false)
    expect(professorMode(null, true)).toBe(false)
  })
  it('starts on the students and keeps the routines and the exercises', () => {
    expect(PROFESSOR_TABS.map(t => t.path)).toEqual(['/trainer', '/plan', '/library', '/settings'])
  })
})
