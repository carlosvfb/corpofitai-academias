import { describe, it, expect } from 'vitest'
import { viewContract } from './gym-contract.js'

describe('viewContract (Settings → Ver contrato)', () => {
  it('returns the contract with the student data and what was accepted', async () => {
    const api = async url => {
      expect(url).toBe('/api/academia/meu-contrato/ver?gym=alfa')
      return { gymName: 'Alfa', version: 2, updatedAt: 5, text: 'CONTRATANTE: Ana, CPF …', acceptedVersion: 2, acceptedAt: 9 }
    }
    expect(await viewContract(api, 'alfa')).toEqual({ gymName: 'Alfa', version: 2, updatedAt: 5, text: 'CONTRATANTE: Ana, CPF …', acceptedVersion: 2, acceptedAt: 9 })
  })
  it('says why when there is nothing to show', async () => {
    expect(await viewContract(async () => { throw Object.assign(new Error('x'), { status: 403 }) }, 'alfa')).toBe('not-student')
    expect(await viewContract(async () => { throw new Error('offline') }, 'alfa')).toBe('error')
    expect(await viewContract(async () => ({ version: 0, text: '' }), 'alfa')).toBe('none')
    expect(await viewContract(async () => ({}), '')).toBe('error')
  })
})
