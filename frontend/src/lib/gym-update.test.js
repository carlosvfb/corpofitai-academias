import { describe, expect, it } from 'vitest'
import { updateOffer } from './gym-update.js'

const brand = { version: '2026.12.25.1430', apkUrl: 'https://p.example/api/apk/publico/demo-fit', apkSha256: 'a'.repeat(64) }

describe('gym app update offer', () => {
  it('offers the gym version when the installed one differs', () => {
    expect(updateOffer(brand, '2026.12.20.0900', null)).toEqual({ version: brand.version, url: brand.apkUrl, sha256: brand.apkSha256 })
  })
  it('offers nothing when it is the same, dismissed, unknown or missing the download or checksum', () => {
    expect(updateOffer(brand, brand.version, null)).toBeNull()
    expect(updateOffer(brand, '1.0', brand.version)).toBeNull()
    expect(updateOffer(brand, '', null)).toBeNull()
    expect(updateOffer({ ...brand, apkSha256: '' }, '1.0', null)).toBeNull()
    expect(updateOffer({ ...brand, apkUrl: '' }, '1.0', null)).toBeNull()
    expect(updateOffer(null, '1.0', null)).toBeNull()
  })
})
