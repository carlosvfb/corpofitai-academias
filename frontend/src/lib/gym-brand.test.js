import { describe, it, expect, vi } from 'vitest'
import { gymSlugFrom, readStoredBrand, loadGymBrand, gymAccentFor, BRAND_KEY } from './gym-brand.js'

const memory = () => {
  const m = new Map()
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }
}
const BRAND = { slug: 'demo-fit', name: 'Academia Demo Fit', appName: 'Demo Fit', appId: 'br.com.corpofitai.app.demo_fit', logoUrl: 'https://p.example/api/logo/g1/logo-a.png', brand: { primary: '#0ea5e9', accent: '#f59e0b' } }
const ok = body => ({ ok: true, json: async () => body })

describe('gymSlugFrom', () => {
  it('reads ?academia= and refuses anything that is not a gym address', () => {
    expect(gymSlugFrom('?academia=demo-fit')).toBe('demo-fit')
    expect(gymSlugFrom('?x=1&academia=smart-gym')).toBe('smart-gym')
    expect(gymSlugFrom('')).toBe(null)
    expect(gymSlugFrom('?academia=../x')).toBe(null)
    expect(gymSlugFrom('?academia=A')).toBe(null)
  })
})

describe('loadGymBrand', () => {
  it('takes the gym from the address, fetches its brand and keeps it for the next start', async () => {
    const storage = memory()
    const fetch = vi.fn(async () => ok({ gym: BRAND }))
    const brand = await loadGymBrand({ search: '?academia=demo-fit', storage, fetch })
    expect(fetch).toHaveBeenCalledWith('/api/academia/marca?slug=demo-fit', expect.anything())
    expect(brand.appName).toBe('Demo Fit')
    expect(readStoredBrand(storage).slug).toBe('demo-fit')
  })

  it('remembers the gym when a later start has no ?academia= in the address', async () => {
    const storage = memory()
    storage.setItem(BRAND_KEY, JSON.stringify(BRAND))
    const fetch = vi.fn(async () => ok({ gym: { ...BRAND, appName: 'Novo nome' } }))
    const brand = await loadGymBrand({ search: '', storage, fetch })
    expect(fetch).toHaveBeenCalledWith('/api/academia/marca?slug=demo-fit', expect.anything())
    expect(brand.appName).toBe('Novo nome')
  })

  it('keeps the last brand it knew when offline, and has none without a gym at all', async () => {
    const storage = memory()
    storage.setItem(BRAND_KEY, JSON.stringify(BRAND))
    const offline = vi.fn(async () => { throw new TypeError('Failed to fetch') })
    expect((await loadGymBrand({ search: '', storage, fetch: offline })).slug).toBe('demo-fit')
    expect(await loadGymBrand({ search: '', storage: memory(), fetch: offline })).toBe(null)
  })

  it('forgets a gym the server no longer knows (removed or paused)', async () => {
    const storage = memory()
    storage.setItem(BRAND_KEY, JSON.stringify(BRAND))
    const gone = vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) }))
    expect(await loadGymBrand({ search: '', storage, fetch: gone })).toBe(null)
    expect(readStoredBrand(storage)).toBe(null)
  })

  it('ignores a stored value that is not a brand', () => {
    const storage = memory()
    storage.setItem(BRAND_KEY, '{"slug":"../x"}')
    expect(readStoredBrand(storage)).toBe(null)
    storage.setItem(BRAND_KEY, 'not json')
    expect(readStoredBrand(storage)).toBe(null)
  })
})

describe('gymAccentFor', () => {
  it('paints the app in the gym colour unless the student picked a colour of their own', () => {
    expect(gymAccentFor({ accent: 'brand' }, BRAND)).toBe('#0ea5e9')
    expect(gymAccentFor({}, BRAND)).toBe('#0ea5e9')
    expect(gymAccentFor({ accent: 'sky' }, BRAND)).toBe(null)
    expect(gymAccentFor({ accent: 'custom', accentCustom: '#ff0000' }, BRAND)).toBe(null)
    expect(gymAccentFor({ accent: 'brand' }, null)).toBe(null)
    expect(gymAccentFor({ accent: 'brand' }, { ...BRAND, brand: { primary: 'red' } })).toBe(null)
  })
})

describe('gym app version, AI and default colour', () => {
  it('a profile still on the default green gets the gym colour', () => {
    expect(gymAccentFor({ accent: 'lime' }, BRAND)).toBe('#0ea5e9')
  })

  it('keeps the version the super-admin published and whether the gym includes the AI', () => {
    const s = memory()
    s.setItem(BRAND_KEY, JSON.stringify({ ...BRAND, version: '1.2.0', ai: true }))
    expect(readStoredBrand(s)).toMatchObject({ version: '1.2.0', ai: true })
    s.setItem(BRAND_KEY, JSON.stringify({ ...BRAND, ai: 'yes' }))
    expect(readStoredBrand(s)).toMatchObject({ version: '', ai: false })
  })
})
