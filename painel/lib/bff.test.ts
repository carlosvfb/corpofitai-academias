import test from 'node:test'
import assert from 'node:assert/strict'
import { isAllowedApiPath, isSameOrigin, apiSessionFromSetCookie, afterLogin, type Me } from './bff.ts'

const headers = (h: Record<string, string>) => ({ get: (k: string) => h[k.toLowerCase()] ?? null })

test('only gym and gym-admin API paths pass the bridge', () => {
  assert.equal(isAllowedApiPath('/api/academia/alunos'), true)
  assert.equal(isAllowedApiPath('/api/academia/catraca/entrada'), true)
  assert.equal(isAllowedApiPath('/api/academia/kit'), true)
  assert.equal(isAllowedApiPath('/api/academia/contrato'), true)
  assert.equal(isAllowedApiPath('/api/academia/contrato/comprovante'), true)
  assert.equal(isAllowedApiPath('/api/admin/academias/update'), true)
  assert.equal(isAllowedApiPath('/api/data'), false)
  assert.equal(isAllowedApiPath('/api/admin/users'), false)
  assert.equal(isAllowedApiPath('/api/academia/../data'), false)
  assert.equal(isAllowedApiPath('/api/academia/alunos/extra'), false)
})

test('a POST must come from a page of the panel itself', () => {
  assert.equal(isSameOrigin(headers({ 'sec-fetch-site': 'same-origin' }), 'painel.test'), true)
  assert.equal(isSameOrigin(headers({ 'sec-fetch-site': 'cross-site' }), 'painel.test'), false)
  assert.equal(isSameOrigin(headers({ 'sec-fetch-site': 'same-site' }), 'painel.test'), false)
  assert.equal(isSameOrigin(headers({ origin: 'https://painel.test' }), 'painel.test'), true)
  assert.equal(isSameOrigin(headers({ origin: 'https://evil.test' }), 'painel.test'), false)
  assert.equal(isSameOrigin(headers({}), 'painel.test'), false)
})

test('keeps the API session cookie, whatever its prefix', () => {
  assert.equal(apiSessionFromSetCookie(['gymsid=abc; Path=/; HttpOnly']), 'gymsid=abc')
  assert.equal(apiSessionFromSetCookie(['other=1', '__Host-gymsid=xyz; Secure']), '__Host-gymsid=xyz')
  assert.equal(apiSessionFromSetCookie(['gymsid=; Max-Age=0']), null)
  assert.equal(apiSessionFromSetCookie([]), null)
})

const me = (admin: boolean, slugs: string[]): Me => ({
  user: { id: 'u', name: 'U', admin },
  gyms: slugs.map(slug => ({ id: slug, slug, name: slug, status: 'active', role: 'manager' }))
})

test('the admin login only lets server admins in', () => {
  assert.deepEqual(afterLogin('admin', me(true, [])), { ok: true, redirect: '/admin' })
  assert.equal(afterLogin('admin', me(false, ['alfa'])).ok, false)
})

test('the gym login sends staff to their gym, or to a list when there are several', () => {
  assert.deepEqual(afterLogin('academias', me(false, ['alfa'])), { ok: true, redirect: '/academias/alfa' })
  assert.deepEqual(afterLogin('academias', me(false, ['alfa', 'beta'])), { ok: true, redirect: '/academias' })
  assert.equal(afterLogin('academias', me(false, [])).ok, false)
})
