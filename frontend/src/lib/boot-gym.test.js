// @vitest-environment happy-dom
// The boot screen in a gym's app (index.html): the gym's logo on white, never openGym's barbell.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../index.html'), 'utf8')
const gymScript = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(b => b.includes('corpofit_gym_brand_v1'))
const bootMarkup = html.match(/<div id="boot"[\s\S]*?<\/svg>\s*<\/div>/)[0]

const run = search => {
  window.history.replaceState(null, '', '/' + (search || ''))
  document.body.innerHTML = bootMarkup
  new Function(gymScript)()
  return document.getElementById('boot')
}
afterEach(() => { localStorage.clear(); window.history.replaceState(null, '', '/') })

describe('boot screen', () => {
  it('keeps the barbell when the app is no gym\'s', () => {
    expect(run().querySelector('svg')).not.toBeNull()
  })
  it('shows the stored gym logo on white instead of the barbell', () => {
    localStorage.setItem('corpofit_gym_brand_v1', JSON.stringify({ slug: 'demo-fit', appName: 'Demo Fit', logoUrl: 'https://x.example/logo.png' }))
    const b = run()
    expect(b.querySelector('svg')).toBeNull()
    expect(b.querySelector('img').getAttribute('src')).toBe('https://x.example/logo.png')
    expect(b.style.background).toMatch(/#ffffff|rgb\(255, 255, 255\)/)
  })
  it('on a first start from the gym address, a plain white screen with no barbell', () => {
    const b = run('?academia=demo-fit')
    expect(b.querySelector('svg')).toBeNull()
    expect(b.querySelector('img')).toBeNull()
  })
})
