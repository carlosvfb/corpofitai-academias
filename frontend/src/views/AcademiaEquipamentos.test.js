import { describe, it, expect } from 'vitest'
import { nextStatuses, STATUS_LABEL } from './AcademiaEquipamentos.jsx'

describe('nextStatuses', () => {
  it('offers every status except the current one', () => {
    expect(nextStatuses('OK')).toEqual(['MANUTENCAO', 'FORA'])
    expect(nextStatuses('FORA')).toEqual(['OK', 'MANUTENCAO'])
  })
})

describe('STATUS_LABEL', () => {
  it('names the three statuses in Portuguese', () => {
    expect(Object.values(STATUS_LABEL)).toEqual(['Funcionando', 'Em manutenção', 'Fora de uso'])
  })
})
