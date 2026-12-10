import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isGymId, uploadPathFor, isApkPathFor, downloadName, formatBytes, parseClientPayload, contentDisposition, MAX_APK_BYTES } from './apk.ts'

test('only gym ids the API mints are accepted', () => {
  assert.equal(isGymId('g_0123456789abcdef'), true)
  assert.equal(isGymId('g_demo_fit'), true)
  for (const bad of ['', 'demo', 'g_', '../g_x', 'g_a/b', 'g_' + 'a'.repeat(60), 42, null]) assert.equal(isGymId(bad), false, String(bad))
})

test('the upload path sits in the gym folder and keeps a plain .apk name', () => {
  assert.equal(uploadPathFor('g_demo_fit', 'CorpoFit Demo v1.4.6.apk'), 'apks/g_demo_fit/CorpoFit-Demo-v1.4.6.apk')
  assert.equal(uploadPathFor('g_demo_fit', '../../etc/passwd'), 'apks/g_demo_fit/etc-passwd.apk')
  assert.equal(uploadPathFor('g_demo_fit', 'app.APK'), 'apks/g_demo_fit/app.apk')
  assert.equal(uploadPathFor('g_demo_fit', 'ação.apk'), 'apks/g_demo_fit/a-o.apk')
  assert.equal(uploadPathFor('g_demo_fit', '...'), 'apks/g_demo_fit/app.apk')
  assert.ok(uploadPathFor('g_demo_fit', 'x'.repeat(300) + '.apk').length < 140)
})

test('a stored path is accepted only in its own gym folder (same rule as the API)', () => {
  assert.equal(isApkPathFor('g_demo_fit', 'apks/g_demo_fit/app-x7Yz.apk'), true)
  for (const p of ['apks/g_outra/app.apk', 'apks/g_demo_fit/../g_outra/app.apk', 'apks/g_demo_fit/sub/app.apk', 'apks/g_demo_fit/app.zip', 'apks/g_demo_fit/.apk', '']) {
    assert.equal(isApkPathFor('g_demo_fit', p), false, p)
  }
})

test('the client payload names one gym, nothing else', () => {
  assert.deepEqual(parseClientPayload('{"gymId":"g_demo_fit"}'), { gymId: 'g_demo_fit' })
  for (const bad of [null, '', 'x', '{}', '{"gymId":"../x"}', '[1]']) assert.equal(parseClientPayload(bad), null, String(bad))
})

test('download name and header are safe for any slug or version', () => {
  assert.equal(downloadName({ slug: 'demo-fit' }, { version: '1.4.6' }), 'demo-fit-1.4.6.apk')
  assert.equal(downloadName({ slug: 'demo-fit' }, { version: '' }), 'demo-fit.apk')
  assert.equal(contentDisposition('demo-fit-1.4.6.apk'), `attachment; filename="demo-fit-1.4.6.apk"; filename*=UTF-8''demo-fit-1.4.6.apk`)
  assert.ok(!contentDisposition('a"b\r\n.apk').includes('\n'))
  assert.ok(!contentDisposition('a"b.apk').slice(0, 30).includes('a"b'))
})

test('sizes read like a person would say them', () => {
  assert.equal(formatBytes(512), '512 B')
  assert.equal(formatBytes(48_000_000), '45,8 MB')
  assert.equal(formatBytes(MAX_APK_BYTES), '300,0 MB')
})
