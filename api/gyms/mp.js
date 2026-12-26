/* Mercado Pago para as academias: cada academia conecta a PRÓPRIA conta (OAuth do Marketplace) e
 * o sistema cria, nessa conta, a assinatura mensal de cada aluno (débito automático no cartão,
 * API de Assinaturas: /preapproval). O dinheiro cai direto na academia. O cartão é digitado pela
 * recepção nos campos seguros do Mercado Pago (MercadoPago.js, chave pública da academia), que
 * devolvem um token de uso único: o sistema nunca vê o número. Sem o aluno no balcão, há o link do
 * Mercado Pago para ele mesmo cadastrar (assinatura "pending"). Funções puras e o cliente REST.
 *
 * Onde ficam os dados (fora de db.gyms, que o painel do super-admin lista inteiro):
 *   db.gymMp[gymId]            a conexão: user_id do vendedor e os tokens SELADOS (AES-256-GCM)
 *   db.gymSubscriptions[gymId] uma assinatura por aluno (id no Mercado Pago, situação, valor)
 *   db.mpOauthStates           os `state` do OAuth, uso único, 10 minutos
 *
 * Docs (mercadopago.com.br/developers): OAuth em docs/security/oauth/creation e renewal;
 * Assinaturas sem plano com status "pending"; notificações com x-signature em payment-notifications. */
import crypto from 'node:crypto';
import { seal, open } from '../integrations/crypto.js';

export const MP_API = 'https://api.mercadopago.com';
export const MP_AUTH = 'https://auth.mercadopago.com/authorization';
export const STATE_TTL_MS = 10 * 60e3;
// O token do vendedor vale 180 dias; renova quando faltar menos que isto.
export const REFRESH_BEFORE_MS = 15 * 24 * 3600e3;
const DEFAULT_TOKEN_LIFE_S = 180 * 24 * 3600;
// Quanto tempo uma consulta ao Mercado Pago espera antes de desistir.
const TIMEOUT_MS = 12_000;

/** O que o servidor precisa saber, das variáveis de ambiente. */
export function mpConfig(env = process.env) {
  const appId = String(env.MP_APP_ID || '').trim();
  const clientSecret = String(env.MP_CLIENT_SECRET || '').trim();
  const redirectUri = String(env.MP_OAUTH_REDIRECT_URI || '').trim();
  const webhookSecret = String(env.MP_WEBHOOK_SECRET || '').trim();
  const publicApi = String(env.PUBLIC_API_URL || env.API_URL || '').trim().replace(/\/+$/, '');
  return { appId, clientSecret, redirectUri, webhookSecret, publicApi, ready: !!(appId && clientSecret && /^https:\/\//.test(redirectUri)) };
}

/** A chave que sela os tokens: derivada do segredo do servidor, separada da das integrações. */
export function mpKey(secret) {
  if (!secret || String(secret).length < 16) throw new Error('mercadopago: server secret missing');
  return Buffer.from(crypto.hkdfSync('sha256', Buffer.from(String(secret)), Buffer.from('corpofit-mercadopago'), Buffer.from('seller tokens v1'), 32));
}
const aad = (gymId, field) => `mp:${gymId}:${field}`;

/* ---------- OAuth ---------- */

export function buildAuthUrl({ appId, redirectUri, state }) {
  const q = new URLSearchParams({ client_id: appId, response_type: 'code', platform_id: 'mp', state, redirect_uri: redirectUri });
  return `${MP_AUTH}?${q}`;
}

/** Um `state` novo, ligado à academia e a quem pediu, guardado com validade curta. */
export function addState(states, { gymId, userId, now }) {
  const state = crypto.randomBytes(24).toString('base64url');
  const live = (Array.isArray(states) ? states : []).filter(s => s.exp > now).slice(-200);
  return { state, states: [...live, { state, gymId, userId, exp: now + STATE_TTL_MS }] };
}

/** Consome o `state` uma única vez: { entry, states } (entry null quando não existe ou venceu). */
export function consumeState(states, state, now) {
  const list = Array.isArray(states) ? states : [];
  const entry = typeof state === 'string' && state ? list.find(s => s.state === state && s.exp > now) || null : null;
  return { entry, states: list.filter(s => s.exp > now && s.state !== state) };
}

/** A conexão para guardar, a partir da resposta de /oauth/token. Tokens sempre selados. */
export function connectionFrom(tok, { key, gymId, now, by, previous = null }) {
  if (!tok || typeof tok.access_token !== 'string' || !tok.access_token) throw new Error('resposta do Mercado Pago sem access_token');
  const life = Number.isFinite(Number(tok.expires_in)) && Number(tok.expires_in) > 0 ? Number(tok.expires_in) : DEFAULT_TOKEN_LIFE_S;
  const refresh = typeof tok.refresh_token === 'string' && tok.refresh_token ? tok.refresh_token : null;
  return {
    userId: String(tok.user_id ?? previous?.userId ?? ''),
    // A chave pública da academia: o formulário de cartão do painel tokeniza com ela. É pública.
    publicKey: typeof tok.public_key === 'string' && tok.public_key ? tok.public_key : (previous?.publicKey || ''),
    access: seal(key, tok.access_token, aad(gymId, 'access')),
    refresh: refresh ? seal(key, refresh, aad(gymId, 'refresh')) : (previous?.refresh || null),
    expiresAt: now + life * 1000,
    scope: typeof tok.scope === 'string' ? tok.scope : (previous?.scope || ''),
    liveMode: tok.live_mode === true || tok.live_mode === 'true' ? true : (previous?.liveMode ?? null),
    connectedAt: previous?.connectedAt || now,
    connectedBy: previous?.connectedBy || by || '',
    refreshedAt: previous ? now : null,
    needsReauth: false
  };
}

/** O que o painel pode ver da conexão (nunca um token). */
export function publicConnection(conn, now) {
  if (!conn) return { connected: false };
  return {
    connected: !conn.needsReauth, needsReauth: !!conn.needsReauth, sellerId: conn.userId || '',
    connectedAt: conn.connectedAt || 0, expiresAt: conn.expiresAt || 0,
    expiringSoon: !!conn.expiresAt && conn.expiresAt - now < REFRESH_BEFORE_MS && !conn.refresh,
    canRefresh: !!conn.refresh, liveMode: conn.liveMode, publicKey: conn.needsReauth ? '' : (conn.publicKey || '')
  };
}

/* ---------- REST ---------- */

/** Chamada ao Mercado Pago: { ok, status, data }. Nunca lança por resposta de erro. */
export async function mpRequest(fetchImpl, { method = 'GET', path, token, body, form, headers = {} }) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(MP_API + path, {
      method,
      signal: ctrl.signal,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(form !== undefined ? { body: JSON.stringify(form) } : {})
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }
    return { ok: res.ok, status: res.status, data };
  } catch (e) {
    return { ok: false, status: 0, data: null, error: e?.name === 'AbortError' ? 'timeout' : 'network' };
  } finally { clearTimeout(timer); }
}

export const exchangeCode = (fetchImpl, cfg, code) => mpRequest(fetchImpl, { method: 'POST', path: '/oauth/token', form: { client_id: cfg.appId, client_secret: cfg.clientSecret, grant_type: 'authorization_code', code, redirect_uri: cfg.redirectUri } });
export const refreshToken = (fetchImpl, cfg, refresh) => mpRequest(fetchImpl, { method: 'POST', path: '/oauth/token', form: { client_id: cfg.appId, client_secret: cfg.clientSecret, grant_type: 'refresh_token', refresh_token: refresh } });

/**
 * O token do vendedor, renovado antes de vencer. { token, conn } quando dá para usar (conn muda se
 * renovou); { token: null, conn } quando precisa conectar de novo. Nunca usa o token da plataforma.
 */
export async function sellerToken({ conn, key, gymId, cfg, fetchImpl, now }) {
  if (!conn || conn.needsReauth) return { token: null, conn };
  const access = open(key, conn.access, aad(gymId, 'access'));
  if (!access) return { token: null, conn: { ...conn, needsReauth: true } };
  const late = conn.expiresAt && conn.expiresAt - now < REFRESH_BEFORE_MS;
  if (!late) return { token: access, conn };
  const refresh = conn.refresh ? open(key, conn.refresh, aad(gymId, 'refresh')) : null;
  if (!refresh) return conn.expiresAt > now ? { token: access, conn } : { token: null, conn: { ...conn, needsReauth: true } };
  const r = await refreshToken(fetchImpl, cfg, refresh);
  if (!r.ok || !r.data?.access_token) return conn.expiresAt > now ? { token: access, conn } : { token: null, conn: { ...conn, needsReauth: true } };
  const next = connectionFrom(r.data, { key, gymId, now, previous: conn });
  return { token: r.data.access_token, conn: next };
}

/* ---------- mensagens ---------- */

/** O motivo de uma recusa do Mercado Pago, em português, para a recepção. */
/* O /preapproval só devolve CC_VAL_433. O motivo real fica no pagamento de validação que o Mercado
 * Pago cria na conta da academia com a nossa external_reference (status_detail). */
const REJECTIONS = {
  cc_rejected_high_risk: 'O antifraude do Mercado Pago recusou o cartão. Tente outro cartão, de preferência de um banco grande, ou peça para o aluno pagar a mensalidade na recepção.',
  cc_rejected_insufficient_amount: 'O cartão não tem limite para a mensalidade. Use outro cartão.',
  cc_rejected_call_for_authorize: 'O banco do cartão pediu autorização. O titular precisa ligar para o banco e liberar a compra, depois digite o cartão de novo.',
  cc_rejected_bad_filled_security_code: 'O código de segurança do cartão está errado. Digite o cartão de novo.',
  cc_rejected_bad_filled_date: 'A validade do cartão está errada. Digite o cartão de novo.',
  cc_rejected_bad_filled_card_number: 'O número do cartão está errado. Digite o cartão de novo.',
  cc_rejected_bad_filled_other: 'Algum dado do cartão está errado. Confira o nome e o CPF do titular e digite de novo.',
  cc_rejected_card_disabled: 'O cartão está bloqueado ou não foi ativado. O titular precisa ativar com o banco.',
  cc_rejected_blacklist: 'O Mercado Pago não aceita este cartão. Use outro cartão.',
  cc_rejected_max_attempts: 'Foram tentativas demais com este cartão. Espere algumas horas ou use outro cartão.',
  cc_rejected_duplicated_payment: 'O Mercado Pago achou que é uma cobrança repetida. Espere alguns minutos e tente de novo.',
  cc_rejected_card_type_not_allowed: 'Este tipo de cartão não aceita débito automático. Use um cartão de crédito.',
  cc_rejected_other_reason: 'O banco recusou o cartão sem dar motivo. O titular pode perguntar ao banco, ou use outro cartão.',
  cc_rejected_card_error: 'O cartão não pôde ser processado. Use outro cartão.'
};

/** A mensagem para o status_detail de uma recusa, ou '' quando não conhecemos o código. */
export const rejectionMessage = detail => REJECTIONS[String(detail || '')] || '';

/** O pagamento de validação de uma assinatura recusada: { status, statusDetail } ou null. */
export async function findValidationRejection(fetchImpl, token, externalReference) {
  const q = new URLSearchParams({ external_reference: externalReference, sort: 'date_created', criteria: 'desc', limit: '5' });
  const r = await mpRequest(fetchImpl, { path: `/v1/payments/search?${q}`, token });
  const p = r.ok && Array.isArray(r.data?.results) ? r.data.results[0] : null;
  return p ? { status: String(p.status || ''), statusDetail: String(p.status_detail || '') } : null;
}

export function refusalMessage(data) {
  const raw = String(data?.message || data?.cause?.[0]?.description || '').slice(0, 200);
  if (/CC_VAL_433|card validation|Credit card validation/i.test(raw)) {
    return 'O Mercado Pago não aprovou o cartão. Confira número, validade, código e CPF, ou use outro cartão. O cartão não pode ser do mesmo titular da conta do Mercado Pago que recebe a mensalidade, e precisa aceitar compras online.';
  }
  if (/payer_email|email/i.test(raw)) return 'O Mercado Pago recusou o e-mail do aluno. Confira se é um e-mail real e diferente do e-mail da conta da academia.';
  if (/card_token|token/i.test(raw)) return 'O cartão expirou no formulário. Feche, abra de novo e digite outra vez.';
  return raw ? `O Mercado Pago recusou: ${raw}` : 'O Mercado Pago recusou o cartão. Tente de novo ou use outro cartão.';
}

/* ---------- assinaturas ---------- */

export const SUB_STATUSES = ['pending', 'authorized', 'paused', 'cancelled'];
const cleanStatus = s => (s === 'canceled' ? 'cancelled' : SUB_STATUSES.includes(s) ? s : 'pending');

/** Uma referência única para reconciliar (até 64 letras, números, - e _). */
export function externalRef(gymId, studentId) {
  const safe = v => String(v).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20);
  return `cf_${safe(gymId)}_${safe(studentId)}_${crypto.randomBytes(5).toString('hex')}`.slice(0, 64);
}

/**
 * O corpo de POST /preapproval, assinatura sem plano, valor do plano do aluno (sempre do servidor).
 * Com `cardTokenId` (cartão digitado na recepção): "authorized", cobra já e todo mês. Sem ele:
 * "pending", e o aluno cadastra o cartão no link (init_point) do Mercado Pago.
 */
export function preapprovalBody({ gym, student, priceCents, planName, externalReference, backUrl, cardTokenId = '' }) {
  if (!Number.isInteger(priceCents) || priceCents <= 0) throw Object.assign(new Error('o plano do aluno não tem valor'), { code: 'no-price' });
  return {
    reason: `Mensalidade ${planName || ''} - ${gym.name || 'academia'}`.replace(/\s+/g, ' ').trim().slice(0, 120),
    external_reference: externalReference,
    payer_email: student.email,
    auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: priceCents / 100, currency_id: 'BRL' },
    back_url: backUrl,
    ...(cardTokenId ? { card_token_id: cardTokenId, status: 'authorized' } : { status: 'pending' })
  };
}

/** A assinatura local, atualizada com o que o Mercado Pago devolveu de /preapproval. */
export function subscriptionFrom(local, pre, now) {
  const summary = pre?.summarized || {};
  return {
    ...local,
    preapprovalId: String(pre?.id ?? local.preapprovalId ?? ''),
    status: cleanStatus(pre?.status ?? local.status),
    initPoint: typeof pre?.init_point === 'string' ? pre.init_point : (local.initPoint || ''),
    amountCents: Number.isFinite(Number(pre?.auto_recurring?.transaction_amount)) ? Math.round(Number(pre.auto_recurring.transaction_amount) * 100) : local.amountCents,
    nextPaymentDate: typeof pre?.next_payment_date === 'string' ? pre.next_payment_date : (local.nextPaymentDate || ''),
    lastChargedDate: typeof summary.last_charged_date === 'string' ? summary.last_charged_date : (local.lastChargedDate || ''),
    chargedCount: Number.isInteger(summary.charged_quantity) ? summary.charged_quantity : (local.chargedCount || 0),
    syncedAt: now,
    updatedAt: now
  };
}

/** A assinatura que vale para o aluno: a mais nova que não foi cancelada, ou a mais nova de todas. */
export function currentSubscription(subs, studentId) {
  const mine = (subs || []).filter(s => s.studentId === studentId).sort((a, b) => b.createdAt - a.createdAt);
  return mine.find(s => s.status !== 'cancelled') || mine[0] || null;
}

/* ---------- pagamentos recebidos ---------- */

/** O mês (AAAA-MM) de uma data, no horário de Brasília. */
export function periodOf(dateIso) {
  const ms = Date.parse(dateIso || '');
  if (!Number.isFinite(ms)) return '';
  return new Date(ms - 3 * 3600e3).toISOString().slice(0, 7);
}
const nextPeriod = p => { const [y, m] = p.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; };

/**
 * Registra uma cobrança aprovada do Mercado Pago como mensalidade paga. Uma vez por pagamento
 * (mpPaymentId). O mês é o da cobrança; se esse mês já estava pago (na recepção, por exemplo), vai
 * para o seguinte ainda em aberto. Devolve { payments, payment } ou { payments, payment: null }.
 */
export function recordMpPayment(payments, { studentId, mpPaymentId, amount, dateIso, preapprovalId, id, now }) {
  const list = Array.isArray(payments) ? payments : [];
  const pid = String(mpPaymentId || '');
  if (!studentId || !pid || list.some(p => p.mpPaymentId === pid)) return { payments: list, payment: null };
  let period = periodOf(dateIso) || new Date(now - 3 * 3600e3).toISOString().slice(0, 7);
  for (let i = 0; i < 3 && list.some(p => p.studentId === studentId && p.period === period); i++) period = nextPeriod(period);
  if (list.some(p => p.studentId === studentId && p.period === period)) return { payments: list, payment: null };
  const cents = Math.round(Number(amount) * 100);
  const payment = {
    id, studentId, amountCents: Number.isInteger(cents) && cents > 0 ? cents : 0, method: 'MERCADOPAGO', period,
    paidOn: (dateIso && /^\d{4}-\d{2}-\d{2}/.test(dateIso) ? new Date(Date.parse(dateIso) - 3 * 3600e3).toISOString().slice(0, 10) : new Date(now - 3 * 3600e3).toISOString().slice(0, 10)),
    mpPaymentId: pid, ...(preapprovalId ? { preapprovalId: String(preapprovalId) } : {}), createdAt: now
  };
  return { payments: [...list, payment], payment };
}

/* ---------- notificações ---------- */

/**
 * Confere o x-signature de uma notificação: manifesto "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
 * com HMAC-SHA256 da assinatura secreta. data.id vem da query e vai em minúsculas; partes ausentes
 * saem do manifesto (docs de notificações do Mercado Pago).
 */
export function verifySignature({ secret, xSignature, xRequestId, dataId }) {
  if (!secret || typeof xSignature !== 'string' || !xSignature) return false;
  const parts = Object.fromEntries(xSignature.split(',').map(p => p.split('=').map(s => s.trim())).filter(p => p.length === 2));
  const { ts, v1 } = parts;
  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  let manifest = '';
  if (dataId) manifest += `id:${/^[A-Za-z0-9]+$/.test(String(dataId)) ? String(dataId).toLowerCase() : String(dataId)};`;
  if (xRequestId) manifest += `request-id:${xRequestId};`;
  manifest += `ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(v1.toLowerCase()));
}

/** O que a notificação diz: { topic, dataId, sellerId }. */
export function readNotification(url, body) {
  const q = new URL(url, 'http://x').searchParams;
  const topic = String(q.get('type') || q.get('topic') || body?.type || body?.topic || '');
  const dataId = String(q.get('data.id') || q.get('id') || body?.data?.id || '');
  const sellerId = String(body?.user_id ?? q.get('user_id') ?? '');
  return { topic, dataId, sellerId };
}
