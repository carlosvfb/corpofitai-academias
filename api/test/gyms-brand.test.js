import test from 'node:test';
import assert from 'node:assert/strict';
import { appIdFor, appNameOf, publicBrand, brandRoutes, APP_ID_PREFIX } from '../gyms/brand.js';
import { parseGym } from '../gyms/registry.js';

const GYM = {
  id: 'g1', slug: 'demo-fit', name: 'Academia Demo Fit', appName: 'Demo Fit', city: 'São Paulo, SP',
  contact: 'contato@demo-fit.example', logoUrl: 'https://painel.example/api/logo/g1?v=1',
  brand: { primary: '#0ea5e9', accent: '#f59e0b' }, status: 'active',
  staff: [{ userId: 'u1', role: 'manager' }], apk: { pathname: 'apks/g1/x.apk' }
};

test('the Android id comes from the slug, so it never changes and updates install on top', () => {
  assert.equal(appIdFor('demo-fit'), `${APP_ID_PREFIX}.demo_fit`);
  assert.equal(appIdFor('smart-gym-centro'), `${APP_ID_PREFIX}.smart_gym_centro`);
  // a segment of a Java package cannot start with a digit
  assert.equal(appIdFor('24h-fitness'), `${APP_ID_PREFIX}.a24h_fitness`);
  assert.match(appIdFor('a-b-c'), /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/);
});

test('the app name falls back to the gym name, cut to what fits under an icon', () => {
  assert.equal(appNameOf(GYM), 'Demo Fit');
  assert.equal(appNameOf({ name: 'Academia Corpo e Mente Unidade Centro' }), 'Academia Corpo e Mente Unidade');
  assert.equal(appNameOf({ name: 'Alfa', appName: '   ' }), 'Alfa');
});

test('public branding has only what the app shows, never staff, contact or where the APK is stored', () => {
  const b = publicBrand(GYM);
  assert.deepEqual(Object.keys(b).sort(), ['ai', 'apkSha256', 'apkUrl', 'appId', 'appName', 'brand', 'kit', 'logoUrl', 'name', 'slug', 'version']);
  assert.equal(b.appId, `${APP_ID_PREFIX}.demo_fit`);
});

test('parseGym keeps an app name and a logo from the panel, and refuses non-https logos', () => {
  const r = parseGym({ name: 'Alfa Gym', appName: '  Alfa  ', logoUrl: 'https://x.example/l.png' });
  assert.equal(r.value.appName, 'Alfa');
  assert.equal(r.value.logoUrl, 'https://x.example/l.png');
  assert.equal(parseGym({ name: 'Alfa Gym', logoUrl: 'http://x.example/l.png' }).value.logoUrl, '');
  assert.equal(parseGym({ name: 'Alfa Gym', appName: 'x'.repeat(80) }).value.appName.length, 30);
});

test('the public route answers by slug, hides paused gyms and never needs a session', async () => {
  const routes = brandRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    db: () => ({ gyms: [GYM, { ...GYM, id: 'g2', slug: 'parada', status: 'paused' }] })
  });
  const call = async url => { const res = {}; await routes['GET /api/academia/marca']({ url }, res); return res; };
  const ok = await call('/api/academia/marca?slug=demo-fit');
  assert.equal(ok.code, 200);
  assert.equal(ok.body.gym.name, 'Academia Demo Fit');
  assert.equal('staff' in ok.body.gym, false);
  assert.equal((await call('/api/academia/marca?slug=parada')).code, 404);
  assert.equal((await call('/api/academia/marca?slug=nao-existe')).code, 404);
  assert.equal((await call('/api/academia/marca?slug=../x')).code, 404);
  assert.equal((await call('/api/academia/marca')).code, 404);
});
