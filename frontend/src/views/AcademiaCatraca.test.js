import { describe, it, expect } from 'vitest'
import { entryLabel, REASON_LABEL } from './AcademiaCatraca.jsx'

describe('entryLabel', () => {
  it('says Liberado when the entry is allowed', () => {
    expect(entryLabel({ allowed: true, reason: 'ok' })).toBe('Liberado')
  })
  it('explains each refusal in Portuguese', () => {
    expect(entryLabel({ allowed: false, reason: 'unpaid' })).toBe(REASON_LABEL.unpaid)
    expect(entryLabel({ allowed: false, reason: 'suspended' })).toBe('Matrícula suspensa')
  })
  it('falls back for an unknown refusal reason', () => {
    expect(entryLabel({ allowed: false, reason: 'x' })).toBe('Recusado')
  })
})
