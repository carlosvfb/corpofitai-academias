import test from 'node:test'
import assert from 'node:assert/strict'
import { logoPathFor, isLogoPathFor, logoUrlFor, logoFileOf, LOGO_TYPES, MAX_LOGO_BYTES } from './logo.ts'

test('the logo goes to the gym folder with a unique, safe name and the right extension', () => {
  assert.equal(logoPathFor('g_demo_fit', 'image/png', 'kq1'), 'logos/g_demo_fit/logo-kq1.png')
  assert.equal(logoPathFor('g_demo_fit', 'image/jpeg', 'kq1'), 'logos/g_demo_fit/logo-kq1.jpg')
  assert.equal(logoPathFor('g_demo_fit', 'image/webp', 'kq1'), 'logos/g_demo_fit/logo-kq1.webp')
  assert.equal(logoPathFor('g_demo_fit', 'image/svg+xml', 'kq1'), null)
  assert.equal(logoPathFor('g_demo_fit', 'image/png', '../x'), null)
})

test('a stored logo path is only valid inside its own gym folder', () => {
  assert.equal(isLogoPathFor('g_demo_fit', 'logos/g_demo_fit/logo-kq1.png'), true)
  for (const p of ['logos/g_outra/logo-kq1.png', 'logos/g_demo_fit/../x.png', 'logos/g_demo_fit/logo.exe', 'apks/g_demo_fit/a.apk', 'logos/g_demo_fit/sub/logo-1.png']) {
    assert.equal(isLogoPathFor('g_demo_fit', p), false, p)
  }
})

test('the public logo address is on the panel and points back to the stored file', () => {
  const url = logoUrlFor('https://painel.example', 'g_demo_fit', 'logos/g_demo_fit/logo-kq1.png')
  assert.equal(url, 'https://painel.example/api/logo/g_demo_fit/logo-kq1.png')
  assert.equal(logoFileOf('g_demo_fit', url), 'logos/g_demo_fit/logo-kq1.png')
  assert.equal(logoFileOf('g_demo_fit', 'https://outro.example/x.png'), null)
  assert.equal(logoFileOf('g_demo_fit', ''), null)
})

test('only small bitmap images are accepted (SVG can carry scripts)', () => {
  assert.deepEqual(LOGO_TYPES, ['image/png', 'image/jpeg', 'image/webp'])
  assert.equal(MAX_LOGO_BYTES, 1024 * 1024)
})
