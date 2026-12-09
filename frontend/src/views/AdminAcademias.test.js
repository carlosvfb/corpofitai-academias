import { describe, it, expect } from 'vitest'
import { gymFormPayload } from './AdminAcademias.jsx'

describe('gymFormPayload', () => {
  it('turns the form into the body the academies route expects', () => {
    const payload = gymFormPayload({ name: 'Alfa', city: 'Recife', contact: 'x@y.z', logoUrl: '', primary: '#112233', accent: '#445566' })
    expect(payload).toEqual({ name: 'Alfa', city: 'Recife', contact: 'x@y.z', logoUrl: '', brand: { primary: '#112233', accent: '#445566' } })
  })
})
