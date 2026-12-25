/* The super-admin's "Gerar APK": the building state, and the routes only the build's token opens. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { apkBuildRoutes, buildTokenOk, failedBuild, startedBuild, STUCK_MS } from '../gyms/apk-build.js';
import { publicBrand } from '../gyms/brand.js';

const TOKEN = 'x'.repeat(40);
const GYM = 'g_0123456789abcdef';
const NOW = 1766620800000;

function harness({ admin = true } = {}) {
  const state = { db: { gyms: [{ id: GYM, slug: 'demo-fit', name: 'Demo Fit', apk: { pathname: `apks/${GYM}/old.apk`, size: 1, version: 'v1' } }] }, now: NOW, saved: 0, audits: [] };
  const routes = apkBuildRoutes({
    json: (res, status, body) => { res.status = status; res.body = body; },
    readBody: async req => req.body,
    requireAdmin: (req, res) => (admin ? { id: 'uAdmin', name: 'Admin' } : (res.status = 403, null)),
    audit: (req, ev) => state.audits.push(ev),
    db: () => state.db,
    saveDb: () => { state.saved++; },
    now: () => state.now,
    token: () => TOKEN
  });
  const call = async (key, { body, auth, url = '/' } = {}) => {
    const res = {};
    await routes[key]({ body, url, headers: { authorization: auth } }, res);
    return res;
  };
  return { state, call, gym: () => state.db.gyms[0] };
}

test('the build token is compared whole, needs Bearer, and an unset or short one never matches', () => {
  assert.equal(buildTokenOk(`Bearer ${TOKEN}`, TOKEN), true);
  assert.equal(buildTokenOk(`Bearer ${TOKEN}x`, TOKEN), false);
  assert.equal(buildTokenOk(TOKEN, TOKEN), false);
  assert.equal(buildTokenOk('Bearer short', 'short'), false);
  assert.equal(buildTokenOk('Bearer ', ''), false);
});

test('a build starts with a plain version, and a failure keeps only a short message and a GitHub log link', () => {
  assert.equal(startedBuild({ version: '1.0 <x>', now: NOW, userId: 'u' }), null);
  assert.deepEqual(startedBuild({ version: '2026.12.25.1430', now: NOW, userId: 'u' }), { status: 'building', startedAt: NOW, by: 'u', version: '2026.12.25.1430' });
  const f = failedBuild({ status: 'building', version: 'v2' }, { error: 'Gradle\nfailed', logUrl: 'https://evil.example/x', now: NOW });
  assert.equal(f.status, 'failed');
  assert.equal(f.error, 'Gradle failed');
  assert.equal(f.logUrl, undefined);
  assert.equal(failedBuild(null, { logUrl: 'https://github.com/o/r/actions/runs/123', now: NOW }).logUrl, 'https://github.com/o/r/actions/runs/123');
});

test('the admin marks a gym as building, once at a time, unless the last one got stuck', async () => {
  const h = harness();
  const r = await h.call('POST /api/admin/academias/apk-build', { body: { id: GYM, version: 'v2' } });
  assert.equal(r.status, 200);
  assert.equal(h.gym().apkBuild.status, 'building');
  assert.equal((await h.call('POST /api/admin/academias/apk-build', { body: { id: GYM, version: 'v3' } })).status, 409);
  h.state.now += STUCK_MS + 1;
  assert.equal((await h.call('POST /api/admin/academias/apk-build', { body: { id: GYM, version: 'v3' } })).status, 200);
  assert.equal((await h.call('POST /api/admin/academias/apk-build', { body: { id: 'g_nope', version: 'v3' } })).status, 404);
});

test('only someone with the token reports the result: the new APK replaces the old and ends the build', async () => {
  const h = harness();
  await h.call('POST /api/admin/academias/apk-build', { body: { id: GYM, version: 'v2' } });
  const apk = { pathname: `apks/${GYM}/demo-fit-v2.apk`, size: 25_000_000, version: 'v2', filename: 'demo-fit-v2.apk' };
  assert.equal((await h.call('POST /api/academias/apk-ci', { body: { id: GYM, apk } })).status, 401);
  assert.equal((await h.call('POST /api/academias/apk-ci', { body: { id: GYM, apk }, auth: 'Bearer wrong' })).status, 401);
  const r = await h.call('POST /api/academias/apk-ci', { body: { id: GYM, apk }, auth: `Bearer ${TOKEN}` });
  assert.equal(r.status, 200);
  assert.equal(r.body.previous.pathname, `apks/${GYM}/old.apk`);
  assert.equal(h.gym().apk.version, 'v2');
  assert.equal(h.gym().apk.uploadedBy, 'build');
  assert.equal(h.gym().apkBuild, undefined);
});

test("a file in another gym's folder is refused, and a reported failure is kept for the panel", async () => {
  const h = harness();
  const bad = await h.call('POST /api/academias/apk-ci', { body: { id: GYM, apk: { pathname: 'apks/g_other/x.apk', size: 10, version: 'v2' } }, auth: `Bearer ${TOKEN}` });
  assert.equal(bad.status, 400);
  await h.call('POST /api/academias/apk-ci', { body: { id: GYM, failed: { error: 'Gradle failed', logUrl: 'https://github.com/o/r/actions/runs/9' } }, auth: `Bearer ${TOKEN}` });
  assert.equal(h.gym().apkBuild.status, 'failed');
  assert.equal(h.gym().apkBuild.logUrl, 'https://github.com/o/r/actions/runs/9');
  assert.equal(h.gym().apk.version, 'v1');
});

test('the panel reads the current APK by slug with the token only', async () => {
  const h = harness();
  assert.equal((await h.call('GET /api/academias/apk-ci', { url: '/?slug=demo-fit' })).status, 401);
  const r = await h.call('GET /api/academias/apk-ci', { url: '/?slug=demo-fit', auth: `Bearer ${TOKEN}` });
  assert.equal(r.body.apk.pathname, `apks/${GYM}/old.apk`);
  assert.equal((await h.call('GET /api/academias/apk-ci', { url: '/?slug=nope-gym', auth: `Bearer ${TOKEN}` })).status, 404);
});

test('the public brand links the update download through the panel, only when there is an APK and a panel', () => {
  const gym = { slug: 'demo-fit', name: 'Demo Fit', apk: { version: 'v2' } };
  assert.equal(publicBrand(gym, { panelUrl: 'https://painel.example' }).apkUrl, 'https://painel.example/api/apk/publico/demo-fit');
  assert.equal(publicBrand(gym).apkUrl, '');
  assert.equal(publicBrand({ slug: 'demo-fit', name: 'x' }, { panelUrl: 'https://painel.example' }).apkUrl, '');
  assert.equal(publicBrand(gym, { panelUrl: 'http://painel.example' }).apkUrl, '');
});
