/* The APK of each academy: what the super-admin may record about a file stored in Vercel Blob. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseApk, apkFileName, MAX_APK_BYTES } from '../gyms/apk.js';

const ctx = { gymId: 'g_0123456789abcdef', now: 1765300000000, userId: 'uAdmin' };
const good = { pathname: 'apks/g_0123456789abcdef/app-release-x7Yz.apk', filename: 'app-release.apk', size: 48_000_000, version: '1.4.6' };

test('a file under the academy folder is accepted and stamped with who and when', () => {
  const r = parseApk(good, ctx);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { ...good, uploadedAt: ctx.now, uploadedBy: 'uAdmin' });
});

test('null removes the record', () => {
  assert.deepEqual(parseApk(null, ctx), { ok: true, value: null });
});

test("a file in another academy's folder, outside apks/ or climbing out is refused", () => {
  for (const pathname of [
    'apks/g_other/app.apk',
    'app.apk',
    'apks/g_0123456789abcdef/../g_other/app.apk',
    'apks/g_0123456789abcdef/sub/app.apk',
    'apks/g_0123456789abcdef/app.exe',
    'apks/g_0123456789abcdef/.apk'
  ]) {
    const r = parseApk({ ...good, pathname }, ctx);
    assert.equal(r.ok, false, pathname);
    assert.equal(r.code, 'apk-path', pathname);
  }
});

test('size must be a positive whole number of bytes under the limit', () => {
  for (const size of [0, -1, 1.5, '100', MAX_APK_BYTES + 1, undefined]) {
    assert.equal(parseApk({ ...good, size }, ctx).code, 'apk-size', String(size));
  }
  assert.equal(parseApk({ ...good, size: MAX_APK_BYTES }, ctx).ok, true);
});

test('the version is optional, short and plain', () => {
  assert.equal(parseApk({ ...good, version: '' }, ctx).value.version, '');
  assert.equal(parseApk({ ...good, version: undefined }, ctx).value.version, '');
  assert.equal(parseApk({ ...good, version: '2.0.0-beta+7' }, ctx).ok, true);
  assert.equal(parseApk({ ...good, version: '1.0 <script>' }, ctx).code, 'apk-version');
  assert.equal(parseApk({ ...good, version: 'x'.repeat(33) }, ctx).code, 'apk-version');
});

test('the original file name is kept only as plain text, cut to 80 characters', () => {
  assert.equal(parseApk({ ...good, filename: 'Minha Academia "v2".apk' }, ctx).value.filename, 'Minha Academia v2.apk');
  assert.equal(parseApk({ ...good, filename: 'a'.repeat(200) + '.apk' }, ctx).value.filename.length, 80);
  assert.equal(parseApk({ ...good, filename: 42 }, ctx).value.filename, '');
});

test('anything but an object or null is refused', () => {
  for (const v of ['x', 1, [], undefined]) assert.equal(parseApk(v, ctx).ok, false);
});

test('the download name says which academy and which version', () => {
  assert.equal(apkFileName({ slug: 'demo-fit' }, { version: '1.4.6' }), 'demo-fit-1.4.6.apk');
  assert.equal(apkFileName({ slug: 'demo-fit' }, { version: '' }), 'demo-fit.apk');
  assert.equal(apkFileName({ slug: '' }, { version: '' }), 'academia.apk');
});
