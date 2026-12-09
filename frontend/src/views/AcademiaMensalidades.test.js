import { describe, it, expect } from 'vitest'
import { reaisToCents, paymentFormPayload, currentPeriod } from './AcademiaMensalidades.jsx'

describe('reaisToCents', () => {
  it('reads Brazilian and dotted amounts into whole centavos', () => {
    expect(reaisToCents('89,90')).toBe(8990)
    expect(reaisToCents('1.234,56')).toBe(123456)
    expect(reaisToCents('89.90')).toBe(8990)
  })
  it('gives NaN for text that is not a number', () => {
    expect(Number.isNaN(reaisToCents('abc'))).toBe(true)
  })
})

describe('paymentFormPayload', () => {
  it('sends centavos and never a card number', () => {
    const payload = paymentFormPayload({ studentId: 'a1', amount: '99,90', method: 'PIX', period: '2026-12', paidOn: '2026-12-05', cardNumber: '4111' })
    expect(payload).toEqual({ studentId: 'a1', amountCents: 9990, method: 'PIX', period: '2026-12', paidOn: '2026-12-05' })
  })
})

describe('currentPeriod', () => {
  it('formats the month as AAAA-MM', () => {
    expect(currentPeriod(new Date('2026-12-09T12:00:00Z'))).toBe('2026-12')
  })
})
