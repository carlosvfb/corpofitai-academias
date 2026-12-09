import { describe, it, expect } from 'vitest'
import { reaisToCents, planFormPayload, formatBRL } from './AcademiaPlanos.jsx'

describe('reaisToCents', () => {
  it('reads Brazilian and dotted amounts into whole centavos', () => {
    expect(reaisToCents('89,90')).toBe(8990)
    expect(reaisToCents('1.234,56')).toBe(123456)
    expect(reaisToCents('89.90')).toBe(8990)
  })
  it('gives NaN for empty or non-numeric text', () => {
    expect(Number.isNaN(reaisToCents(''))).toBe(true)
    expect(Number.isNaN(reaisToCents('abc'))).toBe(true)
  })
})

describe('planFormPayload', () => {
  it('trims the name and sends centavos', () => {
    expect(planFormPayload({ name: '  Musculação ', price: '99,90' })).toEqual({ name: 'Musculação', priceCents: 9990 })
  })
})

describe('formatBRL', () => {
  it('shows reais with two decimals', () => {
    expect(formatBRL(9990)).toMatch(/99,90/)
  })
})
