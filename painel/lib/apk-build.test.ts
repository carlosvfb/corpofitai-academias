import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildLine, buildVersion, isBuilding, isSlug, parseCiResult, STUCK_MS } from './apk-build.ts'

const NOW = Date.UTC(2026, 11, 25, 14, 30)

test('each build gets a date-and-time version that always grows', () => {
  assert.equal(buildVersion(new Date(NOW)), '2026.12.25.1430')
  assert.ok(buildVersion(new Date(NOW + 60_000)) > buildVersion(new Date(NOW)))
})

test('the status line says building, stuck or failed, and nothing when there is no build', () => {
  assert.equal(buildLine(null, NOW), null)
  const b = { status: 'building' as const, startedAt: NOW - 3 * 60_000, version: 'v2' }
  assert.equal(isBuilding(b, NOW), true)
  assert.match(buildLine(b, NOW)!.text, /Gerando a versão v2… há 3 min/)
  assert.equal(isBuilding(b, NOW + STUCK_MS), false)
  assert.match(buildLine(b, NOW + STUCK_MS)!.text, /parou de responder/)
  assert.match(buildLine({ status: 'failed', startedAt: NOW, version: 'v2', error: 'Gradle' }, NOW)!.text, /falhou: Gradle/)
})

test('the workflow result must name a gym and either a plain version and path, or a failure', () => {
  const sha256 = 'a'.repeat(64)
  assert.deepEqual(parseCiResult({ gymId: 'g_demo', pathname: 'apks/g_demo/x.apk', version: '2026.12.25.1430', sha256 }), { gymId: 'g_demo', pathname: 'apks/g_demo/x.apk', version: '2026.12.25.1430', sha256 })
  assert.equal(parseCiResult({ gymId: 'g_demo', pathname: 'apks/g_demo/x.apk', version: 'v2' }), null)
  assert.deepEqual(parseCiResult({ gymId: 'g_demo', failed: { error: 'x', logUrl: 'https://github.com/o/r/actions/runs/1' } }), { gymId: 'g_demo', failed: { error: 'x', logUrl: 'https://github.com/o/r/actions/runs/1' } })
  for (const bad of [null, [], {}, { gymId: '../x', pathname: 'a', version: 'v' }, { gymId: 'g_demo', pathname: 'a', version: '1 <x>' }, { gymId: 'g_demo' }]) assert.equal(parseCiResult(bad), null, JSON.stringify(bad))
})

test('only plain gym addresses are slugs', () => {
  assert.equal(isSlug('demo-fit'), true)
  for (const bad of ['', 'Demo', '-x-', '../a', 'a']) assert.equal(isSlug(bad), false, bad)
})
