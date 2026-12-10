// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ MOBILE: false }))
vi.mock('./mobile.js', () => ({ get MOBILE() { return mocks.MOBILE } }))

import { nativeShell } from './native-shell.js'

afterEach(() => { mocks.MOBILE = false; delete window.Capacitor })

describe('nativeShell', () => {
  it('is false in a browser, which has no native bridge', () => {
    expect(nativeShell()).toBe(false)
  })
  it('is true in the phone build', () => {
    mocks.MOBILE = true
    expect(nativeShell()).toBe(true)
  })
  it('is true in a gym app: the web build inside the native shell', () => {
    window.Capacitor = { isNativePlatform: () => true }
    expect(nativeShell()).toBe(true)
  })
  it('is false when Capacitor is only the web shim', () => {
    window.Capacitor = { isNativePlatform: () => false }
    expect(nativeShell()).toBe(false)
  })
})
