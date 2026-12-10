import { afterEach, describe, expect, it } from 'vitest'
import { appBrand, appName, appVersion, brandText, hasGymBrand, setAppBrand } from './app-brand.js'

const GYM = { slug: 'demo-fit', name: 'Academia Demo Fit', appName: 'Demo Fit', version: '1.2.0', ai: true, logoUrl: 'https://x.example/l.png', brand: { primary: '#0ea5e9', accent: '#f59e0b' } }

afterEach(() => setAppBrand(null))

describe('app-brand', () => {
  it('without a gym the app keeps its own name and version', () => {
    setAppBrand(null)
    expect(hasGymBrand()).toBe(false)
    expect(appName()).toBe('openGym')
    expect(appVersion('9.9.9')).toBe('9.9.9')
    expect(brandText('Made with openGym')).toBe('Made with openGym')
  })

  it('a gym app shows the gym name in every text, and the version the super-admin published', () => {
    setAppBrand(GYM)
    expect(appBrand()).toEqual(GYM)
    expect(appName()).toBe('Demo Fit')
    expect(brandText('Made with openGym · openGym keeps your data')).toBe('Made with Demo Fit · Demo Fit keeps your data')
    expect(appVersion('9.9.9')).toBe('1.2.0')
  })

  it('links and file names that say openGym stay as they are', () => {
    setAppBrand(GYM)
    expect(brandText('see github.com/DuarteSantos8/openGym')).toBe('see github.com/DuarteSantos8/openGym')
    expect(brandText('openGym-backup.json')).toBe('openGym-backup.json')
  })

  it('a gym with no published version falls back to the app build', () => {
    setAppBrand({ ...GYM, version: '' })
    expect(appVersion('9.9.9')).toBe('9.9.9')
    setAppBrand({ ...GYM, appName: '' })
    expect(appName()).toBe('Academia Demo Fit')
  })

  it('anything that is not text passes through', () => {
    setAppBrand(GYM)
    expect(brandText(undefined)).toBe(undefined)
    expect(brandText(3)).toBe(3)
  })
})
