import { describe, it, expect } from 'vitest'
import { pageVisible } from './settings-pages.js'

// In a gym's app the gym's professors see its students by themselves: the student has no
// "Trainer & gym" page to connect or share with anyone.
describe('Trainer & gym settings page', () => {
  const ctx = { trainers: true, user: { id: 'u1' }, demo: false }
  it('shows on a server with trainers', () => expect(pageVisible('trainer', ctx)).toBe(true))
  it('is hidden in a gym app', () => expect(pageVisible('trainer', { ...ctx, gymBrand: true })).toBe(false))
})
