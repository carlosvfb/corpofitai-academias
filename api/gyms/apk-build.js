/* O build automático do APK de uma academia (o botão "Gerar APK" do super-admin).
 *
 * O painel pede ao GitHub Actions que monte o APK (.github/workflows/gym-apk.yml) e marca aqui que a
 * academia está "gerando". Quando o build termina, o próprio workflow avisa pelo painel, que chama as
 * rotas de build desta API com um token compartilhado (GYM_BUILD_TOKEN, o mesmo nos segredos do
 * GitHub e no painel): grava o novo APK no lugar do antigo, ou marca a falha com o link do log.
 *
 *   gym.apkBuild = { status: 'building' | 'failed', startedAt, by, version, error?, logUrl?, endedAt? }
 *
 * O token nunca vale como sessão: só abre estas rotas, e só com 32 caracteres ou mais. */
import { timingSafeEqual } from 'node:crypto';
import { parseApk } from './apk.js';

export const MIN_TOKEN_LENGTH = 32;
const VERSION_RE = /^[0-9A-Za-z.+_-]{1,32}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const LOG_URL_RE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+$/;

/** O pedido traz o token do build? Comparação em tempo constante; sem token configurado, nunca. */
export function buildTokenOk(header, token) {
  if (typeof token !== 'string' || token.length < MIN_TOKEN_LENGTH) return false;
  const m = /^Bearer (.+)$/.exec(typeof header === 'string' ? header : '');
  if (!m) return false;
  const a = Buffer.from(m[1]);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

const text = (v, max) => (typeof v === 'string' ? v.replace(/[\r\n]+/g, ' ').trim().slice(0, max) : '');

/** O estado "gerando" que o painel grava ao pedir o build. */
export function startedBuild({ version, now, userId }) {
  if (typeof version !== 'string' || !VERSION_RE.test(version)) return null;
  return { status: 'building', startedAt: now, by: userId, version };
}

/** O estado de falha que o workflow manda: a mensagem curta e o link do log no GitHub. */
export function failedBuild(previous, { error, logUrl, now }) {
  const url = typeof logUrl === 'string' && LOG_URL_RE.test(logUrl) ? logUrl : '';
  return { ...(previous || {}), status: 'failed', error: text(error, 200) || 'O build falhou.', ...(url ? { logUrl: url } : {}), endedAt: now };
}

export function apkBuildRoutes({ json, readBody, requireAdmin, audit, db, saveDb, now = Date.now, token = () => '' }) {
  const findById = id => (db().gyms || []).find(g => g.id === id) || null;
  const put = gym => { db().gyms = db().gyms.map(g => (g.id === gym.id ? gym : g)); saveDb(); };
  const ciGuard = (req, res) => {
    if (buildTokenOk(req.headers.authorization, token())) return true;
    json(res, 401, { error: 'token do build inválido', code: 'build-token' });
    return false;
  };

  return {
    // O painel marca a academia como "gerando" antes de pedir o build ao GitHub (ou desfaz, se o
    // GitHub recusar). { id, version } começa; { id, failed: { error } } marca a falha do pedido.
    'POST /api/admin/academias/apk-build': async (req, res) => {
      const user = requireAdmin(req, res);
      if (!user) return;
      const body = await readBody(req) || {};
      const gym = findById(typeof body.id === 'string' ? body.id : '');
      if (!gym) return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      if (body.failed) {
        put({ ...gym, apkBuild: failedBuild(gym.apkBuild, { error: body.failed.error, now: now() }) });
        return json(res, 200, { ok: true });
      }
      if (gym.apkBuild?.status === 'building' && now() - (gym.apkBuild.startedAt || 0) < STUCK_MS) {
        return json(res, 409, { error: 'Já existe um APK sendo gerado para esta academia.', code: 'building' });
      }
      const build = startedBuild({ version: body.version, now: now(), userId: user.id });
      if (!build) return json(res, 400, { error: 'versão inválida', code: 'apk-version' });
      put({ ...gym, apkBuild: build });
      audit(req, 'admin.academia.apk.build', { user, msg: `${gym.name} ${build.version}` });
      json(res, 200, { ok: true, apkBuild: build });
    },

    // O workflow terminou (chamado pelo painel com o token): { id, apk } grava o APK novo e encerra o
    // "gerando"; { id, failed: { error, logUrl } } marca a falha. Devolve o registro anterior, para o
    // painel apagar o arquivo substituído.
    'POST /api/academias/apk-ci': async (req, res) => {
      if (!ciGuard(req, res)) return;
      const body = await readBody(req) || {};
      const gym = findById(typeof body.id === 'string' ? body.id : '');
      if (!gym) return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      if (body.failed) {
        put({ ...gym, apkBuild: failedBuild(gym.apkBuild, { ...body.failed, now: now() }) });
        audit(req, 'academia.apk.build.failed', { msg: gym.name });
        return json(res, 200, { ok: true });
      }
      const parsed = parseApk(body.apk, { gymId: gym.id, now: now(), userId: 'build' });
      if (!parsed.ok || !parsed.value) return json(res, 400, { error: parsed.error || 'envie o APK', code: parsed.code || 'apk' });
      const previous = gym.apk || null;
      const { apkBuild: _done, ...rest } = gym;
      put({ ...rest, apk: parsed.value, updatedAt: now() });
      audit(req, 'academia.apk.build.done', { msg: `${gym.name} ${parsed.value.version}` });
      json(res, 200, { ok: true, apk: parsed.value, previous });
    },

    // O APK atual de uma academia ativa, para o painel entregar ao aluno (link de atualização do app).
    'GET /api/academias/apk-ci': async (req, res) => {
      if (!ciGuard(req, res)) return;
      const slug = new URL(req.url, 'http://x').searchParams.get('slug') || '';
      const gym = SLUG_RE.test(slug) ? (db().gyms || []).find(g => g.slug === slug && g.status !== 'paused') : null;
      if (!gym || !gym.apk) return json(res, 404, { error: 'esta academia não tem APK', code: 'not-found' });
      json(res, 200, { id: gym.id, slug: gym.slug, apk: gym.apk });
    }
  };
}

// Um build que nunca avisou (o runner caiu antes do passo final) não trava o botão para sempre.
export const STUCK_MS = 45 * 60_000;
