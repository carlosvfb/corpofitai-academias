import { describe, expect, it } from 'vitest'
import { goalsOf, profileLines } from './coach.js'

describe('goalsOf', () => {
  it('reads every goal picked, main one first, each once', () => {
    expect(goalsOf({ goal: 'muscle', goals: ['muscle', 'general', 'muscle'] })).toEqual(['muscle', 'general'])
  })
  it('a profile from before several goals holds its single goal', () => {
    expect(goalsOf({ goal: 'strength' })).toEqual(['strength'])
    expect(goalsOf({ goal: null, goals: [] })).toEqual([])
    expect(goalsOf(null)).toEqual([])
  })
})

describe('profileLines', () => {
  it('shows each goal on its own line, in the order picked', () => {
    expect(profileLines({ goal: 'muscle', goals: ['muscle', 'general'] }).slice(0, 2)).toEqual(['Build muscle', 'General fitness'])
  })
})
