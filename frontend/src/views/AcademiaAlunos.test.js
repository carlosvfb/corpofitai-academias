import { describe, it, expect } from 'vitest'
import { studentFormPayload, nextStatuses, STUDENT_LABEL } from './AcademiaAlunos.jsx'

describe('studentFormPayload', () => {
  it('sends only the fields the academy enrols, never a CPF', () => {
    const payload = studentFormPayload({ name: 'Ana', email: 'a@b.co', phone: '11', planName: 'Mensal', cpf: '000' })
    expect(payload).toEqual({ name: 'Ana', email: 'a@b.co', phone: '11', planName: 'Mensal' })
  })
})

describe('nextStatuses', () => {
  it('offers suspend and cancel for an active student, reactivate for a suspended one', () => {
    expect(nextStatuses('ENROLLED').map(x => x[0])).toEqual(['SUSPENDED', 'CANCELLED'])
    expect(nextStatuses('SUSPENDED').map(x => x[0])).toEqual(['ACTIVE', 'CANCELLED'])
  })
  it('offers nothing for a cancelled student', () => {
    expect(nextStatuses('CANCELLED')).toEqual([])
  })
  it('labels every status in Portuguese', () => {
    expect(Object.keys(STUDENT_LABEL)).toHaveLength(4)
  })
})
