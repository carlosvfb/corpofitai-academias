import { describe, expect, it } from 'vitest'
import { accessLine, nextFetchMs, passError, passExpired, RETRY_SEC } from './entry-pass-view.js'

const NOW = 1_000_000

describe('nextFetchMs', () => {
  it('follows the server and never waits past the pass expiry', () => {
    expect(nextFetchMs({ refreshSec: 20, expiresAt: NOW + 60_000 }, NOW)).toBe(20_000)
    expect(nextFetchMs({ refreshSec: 20, expiresAt: NOW + 12_000 }, NOW)).toBe(7_000)
    expect(nextFetchMs({ refreshSec: 999, expiresAt: NOW + 600_000 }, NOW)).toBe(50_000)
    expect(nextFetchMs({ refreshSec: 1, expiresAt: NOW + 60_000 }, NOW)).toBe(5_000)
  })
  it('retries soon when there is no pass or it is about to expire', () => {
    expect(nextFetchMs(null, NOW)).toBe(RETRY_SEC * 1000)
    expect(nextFetchMs({ refreshSec: 20, expiresAt: NOW }, NOW)).toBe(1000)
  })
})

describe('passExpired', () => {
  it('a pass past its expiry, or none, is not shown as valid', () => {
    expect(passExpired({ expiresAt: NOW + 1 }, NOW)).toBe(false)
    expect(passExpired({ expiresAt: NOW }, NOW)).toBe(true)
    expect(passExpired(null, NOW)).toBe(true)
  })
})

describe('accessLine', () => {
  it('says the entry is open when the month is paid', () => {
    expect(accessLine({ allowed: true, reason: 'ok' })).toMatchObject({ tone: 'ok', title: 'Entrada liberada' })
  })
  it('names why the turnstile will refuse', () => {
    expect(accessLine({ allowed: false, reason: 'unpaid' })).toMatchObject({ tone: 'warn', title: 'Mensalidade do mês em aberto' })
    expect(accessLine({ allowed: false, reason: 'suspended' })).toMatchObject({ tone: 'bad', title: 'Matrícula suspensa' })
    expect(accessLine({ allowed: false, reason: 'whatever' })).toMatchObject({ tone: 'bad', title: 'Entrada não liberada' })
  })
})

describe('passError', () => {
  it('tells a student who is not registered, one signed out and one offline apart', () => {
    expect(passError({ status: 404, data: { code: 'not-student' } }).title).toBe('Conta não cadastrada nesta academia')
    expect(passError({ status: 401 }).title).toBe('Entre na sua conta')
    expect(passError(new Error('offline')).title).toBe('Sem conexão')
  })
})
