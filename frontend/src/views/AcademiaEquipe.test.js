import { describe, it, expect } from 'vitest'
import { staffFormPayload, ROLE_LABEL } from './AcademiaEquipe.jsx'

describe('staffFormPayload', () => {
  it('trims the e-mail and sends only the e-mail and the role', () => {
    expect(staffFormPayload({ email: '  bia@alfa.example ', role: 'reception', userId: 'x' })).toEqual({ email: 'bia@alfa.example', role: 'reception' })
  })
})

describe('ROLE_LABEL', () => {
  it('names both roles in Portuguese', () => {
    expect(ROLE_LABEL).toEqual({ manager: 'Gerente', reception: 'Recepção' })
  })
})
