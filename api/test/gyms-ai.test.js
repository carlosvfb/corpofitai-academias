import test from 'node:test';
import assert from 'node:assert/strict';
import { aiGymsFor, aiAllowed, coachBootstrap, COACH_RULES } from '../gyms/ai.js';

const db = () => ({
  gyms: [
    { id: 'g_a', slug: 'com-ia', status: 'active', aiEnabled: true, staff: [{ userId: 'u_staff', role: 'owner' }] },
    { id: 'g_b', slug: 'sem-ia', status: 'active', aiEnabled: false, staff: [{ userId: 'u_staff2', role: 'owner' }] },
    { id: 'g_c', slug: 'pausada', status: 'paused', aiEnabled: true, staff: [] }
  ],
  gymStudents: {
    g_a: [{ id: 's1', email: 'aluno@ia.com', status: 'ACTIVE' }, { id: 's2', email: 'saiu@ia.com', status: 'CANCELLED' }],
    g_b: [{ id: 's3', email: 'aluno@semia.com', status: 'ACTIVE' }],
    g_c: [{ id: 's4', email: 'aluno@pausada.com', status: 'ACTIVE' }]
  }
});
const isAdmin = u => u?.id === 'u_admin';

test('the AI is for the students and staff of a gym that has it switched on', () => {
  const d = db();
  assert.equal(aiAllowed({ db: d, user: { id: 'u1', email: 'aluno@ia.com' }, isAdmin }), true);
  assert.equal(aiAllowed({ db: d, user: { id: 'u1', email: 'ALUNO@IA.COM' }, isAdmin }), true);
  assert.equal(aiAllowed({ db: d, user: { id: 'u_staff' }, isAdmin }), true);
  assert.deepEqual(aiGymsFor(d, { id: 'u1', email: 'aluno@ia.com' }).map(g => g.id), ['g_a']);
});

test('no AI for a gym without it, a paused gym, a cancelled student or someone from no gym', () => {
  const d = db();
  for (const user of [
    { id: 'u2', email: 'aluno@semia.com' }, { id: 'u_staff2' }, { id: 'u3', email: 'aluno@pausada.com' },
    { id: 'u4', email: 'saiu@ia.com' }, { id: 'u5', email: 'ninguem@x.com' }, { id: 'u6' }
  ]) assert.equal(aiAllowed({ db: d, user, isAdmin }), false, JSON.stringify(user));
  assert.equal(aiAllowed({ db: d, user: null, isAdmin }), false);
});

test('the server admin always has the AI, to set it up and try it', () => {
  assert.equal(aiAllowed({ db: { gyms: [] }, user: { id: 'u_admin' }, isAdmin }), true);
});

function fakeStore(initial = {}) {
  let cfg = { enabled: false, provider: 'fixture', models: {}, providerOptions: {}, auth: {}, ...initial };
  const saves = [];
  return {
    saves,
    PROVIDERS: { fixture: {}, anthropic: { runtime: 'HTTPS' }, claude: { runtime: 'Claude Agent SDK' } },
    load: () => cfg,
    save: p => { saves.push('save'); cfg = { ...cfg, ...p }; },
    saveModel: (p, m) => { saves.push('model'); cfg = { ...cfg, models: { ...cfg.models, [p]: m } }; },
    saveOptions: (p, o) => { saves.push('options'); cfg = { ...cfg, providerOptions: { ...cfg.providerOptions, [p]: o } }; },
    saveAuth: (p, a) => { saves.push('auth'); cfg = { ...cfg, auth: { ...cfg.auth, [p]: a } }; },
    authFor: (c, p) => c.auth?.[p],
    encrypt: o => JSON.stringify(o),
    decrypt: s => (s ? JSON.parse(s) : null)
  };
}

test('the platform key turns the coach on with Claude, the Brazilian rules and the chosen model', () => {
  const store = fakeStore();
  const r = coachBootstrap({ cfgStore: store, env: { AI_API_KEY: 'sk-test', AI_MODEL: 'claude-x' } });
  assert.deepEqual(r, { configured: true, provider: 'anthropic', model: 'claude-x' });
  const cfg = store.load();
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.provider, 'anthropic');
  assert.equal(cfg.authMode, 'instance');
  assert.equal(cfg.systemExtra, COACH_RULES);
  assert.match(COACH_RULES, /Brazilian Portuguese/);
  assert.equal(cfg.models.anthropic, 'claude-x');
  assert.equal(store.decrypt(cfg.auth.anthropic.data).token, 'sk-test');
});

test('web search is on and a whole plan fits the output limit, unless the environment says otherwise', () => {
  const store = fakeStore();
  coachBootstrap({ cfgStore: store, env: { AI_API_KEY: 'sk-test' } });
  assert.equal(store.load().web, true);
  assert.equal(store.load().maxOutputTokens, 32000);
  coachBootstrap({ cfgStore: store, env: { AI_API_KEY: 'sk-test', AI_WEB: '0', AI_MAX_OUTPUT_TOKENS: '12000' } });
  assert.equal(store.load().web, false);
  assert.equal(store.load().maxOutputTokens, 12000);
});

test('nothing is written again while the settings stay the same', () => {
  const store = fakeStore();
  coachBootstrap({ cfgStore: store, env: { AI_API_KEY: 'sk-test' } });
  const n = store.saves.length;
  coachBootstrap({ cfgStore: store, env: { AI_API_KEY: 'sk-test' } });
  assert.equal(store.saves.length, n);
  coachBootstrap({ cfgStore: store, env: { AI_API_KEY: 'sk-new' } });
  assert.ok(store.saves.length > n);
});

test('without a key, or with a provider that is not plain HTTPS, the coach is left alone', () => {
  const store = fakeStore();
  assert.equal(coachBootstrap({ cfgStore: store, env: {} }).configured, false);
  assert.equal(coachBootstrap({ cfgStore: store, env: { AI_API_KEY: 'k', AI_PROVIDER: 'claude' } }).configured, false);
  assert.equal(store.saves.length, 0);
});

test('the coach routes refuse a student whose gym has no AI, and let the admin routes through', async () => {
  const { gateCoachRoutes } = await import('../gyms/ai.js');
  const calls = [];
  let boots = 0;
  const routes = gateCoachRoutes({
    'POST /api/coach/ask': async () => calls.push('ask'),
    'POST /api/coach/forget': async () => calls.push('forget'),
    'GET /api/admin/coach': async () => calls.push('admin')
  }, {
    json: (res, status, body) => calls.push(`${status}:${body.code}`),
    readSession: req => req.user,
    allowed: u => u.id === 'ok',
    bootstrap: () => { boots++; }
  });
  await routes['POST /api/coach/ask']({ user: { id: 'ok' } }, {});
  await routes['POST /api/coach/ask']({ user: { id: 'no' } }, {});
  await routes['POST /api/coach/forget']({ user: { id: 'no' } }, {});
  await routes['GET /api/admin/coach']({ user: { id: 'no' } }, {});
  assert.deepEqual(calls, ['ask', '503:off', 'forget', 'admin']);
  assert.equal(boots, 4);
});
