/* Rotas do Mercado Pago das academias (gyms/mp.js tem as regras).
 *   Gerente:   GET  /api/academia/mercadopago            a conexão da conta da academia
 *              POST /api/academia/mercadopago/conectar   devolve o link de autorização (OAuth)
 *              POST /api/academia/mercadopago/desconectar
 *   Equipe:    GET  /api/academia/assinaturas            a assinatura de cada aluno
 *              POST /api/academia/assinaturas            { studentId } cria e devolve o link do cartão
 *              POST /api/academia/assinaturas/acao       { studentId, action: pause|reactivate|cancel }
 *              POST /api/academia/assinaturas/sincronizar   consulta o Mercado Pago e atualiza tudo
 *   Aluno:     GET/POST /api/academia/minha-assinatura   a própria, e o link para ativar
 *   Mercado Pago: GET /api/mp/oauth/callback, POST /api/mp/webhook, GET /api/mp/assinatura/retorno */
import crypto from 'node:crypto';
import { canManageGym, staffRole } from './access.js';
import { currentPeriodUtc, statusAfterPayment } from './access-control.js';
import { setStatus } from './students.js';
import {
  mpConfig, mpKey, buildAuthUrl, addState, consumeState, connectionFrom, publicConnection, mpRequest, exchangeCode,
  sellerToken, refusalMessage, externalRef, preapprovalBody, subscriptionFrom, currentSubscription, recordMpPayment, verifySignature, readNotification, findValidationRejection, rejectionMessage } from './mp.js';

// Quantas assinaturas uma sincronização consulta por vez (as que estão há mais tempo sem consulta).
const SYNC_BATCH = 25;
const ACTIONS = { pause: 'paused', reactivate: 'authorized', cancel: 'cancelled' };
const lower = v => (typeof v === 'string' ? v.trim().toLowerCase() : '');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mpRoutes({ json, readBody, readSession, isAdmin, audit, db, saveDb, secret, panelUrl = () => '', fetchImpl = globalThis.fetch, env = process.env, now = Date.now }) {
  const cfg = () => mpConfig(env);
  const key = () => mpKey(secret);
  const newId = p => p + crypto.randomBytes(8).toString('hex');
  const gymBySlug = req => db().gyms.find(g => g.slug === (new URL(req.url, 'http://x').searchParams.get('gym') || '')) || null;
  const conn = gymId => db().gymMp?.[gymId] || null;
  const setConn = (gymId, c) => { db().gymMp = { ...(db().gymMp || {}), [gymId]: c }; };
  const subs = gymId => db().gymSubscriptions?.[gymId] || [];
  const setSubs = (gymId, list) => { db().gymSubscriptions = { ...(db().gymSubscriptions || {}), [gymId]: list }; };
  const students = gymId => db().gymStudents?.[gymId] || [];
  const payments = gymId => db().gymPayments?.[gymId] || [];
  const apiOrigin = () => { const c = cfg(); if (c.publicApi) return c.publicApi; try { return new URL(c.redirectUri).origin; } catch { return ''; } };

  const staffGuard = (req, res) => {
    const user = readSession(req);
    if (!user) { json(res, 401, { error: 'not signed in' }); return null; }
    const gym = gymBySlug(req);
    if (!gym) { json(res, 404, { error: 'academia não encontrada', code: 'not-found' }); return null; }
    if (!canManageGym({ user, gym, isAdmin })) { json(res, 403, { error: 'forbidden' }); return null; }
    return { user, gym, manager: isAdmin(user) || staffRole(gym, user.id) === 'manager' };
  };
  const managerGuard = (req, res) => {
    const ctx = staffGuard(req, res);
    if (ctx && !ctx.manager) { json(res, 403, { error: 'só o gerente conecta a conta do Mercado Pago', code: 'forbidden' }); return null; }
    return ctx;
  };

  /** O token da academia, renovado e salvo se mudou. null quando precisa conectar de novo. */
  async function tokenFor(gymId) {
    const before = conn(gymId);
    const out = await sellerToken({ conn: before, key: key(), gymId, cfg: cfg(), fetchImpl, now: now() });
    if (out.conn && out.conn !== before) { setConn(gymId, out.conn); saveDb(); }
    return out.token;
  }

  const priceFor = (gymId, student) => {
    const plan = (db().gymPlans?.[gymId] || []).find(p => p.name === student.planName && p.active !== false);
    return plan ? { priceCents: plan.priceCents, planName: plan.name } : null;
  };

  const view = (gymId, s) => {
    const sub = currentSubscription(subs(gymId), s.id);
    return { studentId: s.id, name: s.name, email: s.email, planName: s.planName || '', status: s.status, price: priceFor(gymId, s)?.priceCents || 0, subscription: sub ? {
      status: sub.status, amountCents: sub.amountCents, nextPaymentDate: sub.nextPaymentDate || '', lastChargedDate: sub.lastChargedDate || '',
      chargedCount: sub.chargedCount || 0, initPoint: sub.status === 'pending' ? sub.initPoint : '', createdAt: sub.createdAt, syncedAt: sub.syncedAt || 0
    } : null };
  };

  /** Cria a assinatura do aluno no Mercado Pago (ou devolve a pendente que já existe). */
  async function createFor(gym, student, by, { cardTokenId = '', deviceId = '' } = {}) {
    if (!student || student.status === 'CANCELLED') return { code: 404, error: 'aluno não encontrado ou cancelado', err: 'not-found' };
    const existing = currentSubscription(subs(gym.id), student.id);
    if (existing && existing.status === 'authorized') return { code: 409, error: 'esse aluno já tem débito automático ativo', err: 'active' };
    if (!cardTokenId && existing && existing.status === 'pending' && existing.initPoint) return { code: 200, sub: existing };
    const price = priceFor(gym.id, student);
    if (!price) return { code: 400, error: 'o aluno precisa de um plano com valor (Planos) antes do débito automático', err: 'no-plan' };
    const token = await tokenFor(gym.id);
    if (!token) return { code: 409, error: 'conecte a conta do Mercado Pago da academia primeiro', err: 'not-connected' };
    const externalReference = externalRef(gym.id, student.id);
    let body;
    try { body = preapprovalBody({ gym, student, ...price, externalReference, cardTokenId, backUrl: `${apiOrigin()}/api/mp/assinatura/retorno?gym=${encodeURIComponent(gym.slug)}` }); }
    catch (e) { return { code: 400, error: e.message, err: e.code || 'invalid' }; }
    // O Device ID do navegador da recepção (security.js do Mercado Pago) vai para o antifraude.
    const r = await mpRequest(fetchImpl, { method: 'POST', path: '/preapproval', token, body, headers: deviceId ? { 'X-meli-session-id': deviceId } : {} });
    if (!r.ok || !r.data?.id) {
      // Só o código e a explicação do Mercado Pago (nunca o token do cartão nem dados do aluno).
      const cause = Array.isArray(r.data?.cause) ? r.data.cause.map(x => `${x.code || ''}:${x.description || ''}`).join(' | ').slice(0, 300) : '';
      const validation = cardTokenId && r.status >= 400 && r.status < 500 ? await findValidationRejection(fetchImpl, token, externalReference) : null;
      console.error('mercadopago: preapproval create failed', gym.slug, r.status, r.data?.message || r.error || '', r.data?.error || '', cause, cardTokenId ? 'desk' : 'link', deviceId ? 'device' : 'no-device', validation ? `validation=${validation.status}/${validation.statusDetail}` : 'validation=none');
      const real = rejectionMessage(validation?.statusDetail);
      return { code: 502, error: r.status >= 400 && r.status < 500 ? (real || refusalMessage(r.data)) : 'O Mercado Pago não respondeu. Tente de novo.', err: 'mp' };
    }
    const at = now();
    const sub = subscriptionFrom({ id: newId('sub_'), studentId: student.id, externalReference, createdAt: at, createdBy: by, via: cardTokenId ? 'desk' : 'link' }, r.data, at);
    // Um link pendente antigo do mesmo aluno deixa de valer quando o cartão é cadastrado no balcão.
    const stale = cardTokenId && existing && existing.status === 'pending' ? existing.id : null;
    setSubs(gym.id, [...subs(gym.id).map(s => (s.id === stale ? { ...s, status: 'cancelled', updatedAt: at } : s)), sub]);
    saveDb();
    return { code: 200, sub };
  }

  /** Grava uma cobrança aprovada da assinatura como mensalidade paga. */
  function recordCharge(gymId, sub, { paymentId, amount, dateIso }) {
    const out = recordMpPayment(payments(gymId), { studentId: sub.studentId, mpPaymentId: paymentId, amount, dateIso, preapprovalId: sub.preapprovalId, id: newId('p_'), now: now() });
    if (!out.payment) return null;
    db().gymPayments = { ...(db().gymPayments || {}), [gymId]: out.payments };
    // Pagou o mês: o aluno matriculado fica ativo (a recepção não ativa ninguém à mão).
    const student = students(gymId).find(s => s.id === sub.studentId);
    const nextStatus = statusAfterPayment(student, out.payment.period, currentPeriodUtc(now()));
    if (nextStatus) db().gymStudents = { ...(db().gymStudents || {}), [gymId]: students(gymId).map(s => (s.id === student.id ? { ...s, status: nextStatus, updatedAt: now() } : s)) };
    return out.payment;
  }

  const replaceSub = (gymId, next) => setSubs(gymId, subs(gymId).map(s => (s.id === next.id ? next : s)));
  const findSub = (gymId, { preapprovalId, externalReference }) => subs(gymId).find(s => (preapprovalId && s.preapprovalId === String(preapprovalId)) || (externalReference && s.externalReference === externalReference)) || null;

  /** Consulta uma assinatura e as cobranças dela no Mercado Pago. Devolve quantas cobranças entraram. */
  async function syncOne(gymId, token, sub) {
    const r = await mpRequest(fetchImpl, { path: `/preapproval/${encodeURIComponent(sub.preapprovalId)}`, token });
    if (!r.ok || !r.data) return { ok: false, added: 0 };
    const next = subscriptionFrom(sub, r.data, now());
    const keys = ['status', 'amountCents', 'nextPaymentDate', 'lastChargedDate', 'chargedCount', 'initPoint'];
    const changed = keys.some(k => next[k] !== sub[k]);
    if (changed) replaceSub(gymId, next);
    let added = 0;
    const list = await mpRequest(fetchImpl, { path: `/authorized_payments/search?preapproval_id=${encodeURIComponent(sub.preapprovalId)}`, token });
    for (const ap of (list.ok && Array.isArray(list.data?.results) ? list.data.results : [])) {
      const pay = ap?.payment || {};
      if (pay.status !== 'approved' || !pay.id) continue;
      if (recordCharge(gymId, next, { paymentId: pay.id, amount: ap.transaction_amount, dateIso: ap.debit_date || ap.date_created })) added++;
    }
    return { ok: true, added, changed: changed || added > 0 };
  }

  async function syncGym(gym, { all = false } = {}) {
    const token = await tokenFor(gym.id);
    if (!token) return { ok: false, code: 'not-connected' };
    const current = new Map();
    for (const s of subs(gym.id)) if (s.preapprovalId && s.status !== 'cancelled') current.set(s.id, s);
    const queue = [...current.values()].sort((a, b) => (a.syncedAt || 0) - (b.syncedAt || 0)).slice(0, all ? 200 : SYNC_BATCH);
    let checked = 0, added = 0, failed = 0, changed = false;
    for (const s of queue) {
      const out = await syncOne(gym.id, token, s);
      if (out.ok) { checked++; added += out.added; changed = changed || out.changed; } else failed++;
    }
    // Só grava quando o Mercado Pago trouxe algo novo: uma gravação à toa poderia passar por cima
    // do que outra tela salvou enquanto esta consulta esperava o Mercado Pago.
    if (changed) saveDb();
    return { ok: true, checked, added, failed, remaining: Math.max(0, current.size - queue.length) };
  }

  return {
    /* ---------- conexão da conta (gerente) ---------- */
    'GET /api/academia/mercadopago': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      json(res, 200, { configured: cfg().ready, canConnect: ctx.manager, ...publicConnection(conn(ctx.gym.id), now()) });
    },

    'POST /api/academia/mercadopago/conectar': async (req, res) => {
      const ctx = managerGuard(req, res);
      if (!ctx) return;
      const c = cfg();
      if (!c.ready) return json(res, 503, { error: 'o Mercado Pago ainda não foi configurado no servidor (MP_APP_ID, MP_CLIENT_SECRET, MP_OAUTH_REDIRECT_URI)', code: 'not-configured' });
      const { state, states } = addState(db().mpOauthStates, { gymId: ctx.gym.id, userId: ctx.user.id, now: now() });
      db().mpOauthStates = states;
      saveDb();
      json(res, 200, { url: buildAuthUrl({ appId: c.appId, redirectUri: c.redirectUri, state }) });
    },

    'POST /api/academia/mercadopago/desconectar': async (req, res) => {
      const ctx = managerGuard(req, res);
      if (!ctx) return;
      const { [ctx.gym.id]: _gone, ...rest } = db().gymMp || {};
      db().gymMp = rest;
      saveDb();
      audit(req, 'academia.mercadopago.desconectar', { user: ctx.user, msg: ctx.gym.slug });
      json(res, 200, { ok: true });
    },

    // O Mercado Pago volta aqui depois que a academia autoriza. O `state` é de uso único e vale 10 min.
    'GET /api/mp/oauth/callback': async (req, res) => {
      const q = new URL(req.url, 'http://x').searchParams;
      const { entry, states } = consumeState(db().mpOauthStates, q.get('state') || '', now());
      db().mpOauthStates = states;
      const gym = entry ? db().gyms.find(g => g.id === entry.gymId) : null;
      const back = result => {
        const base = String(panelUrl() || '').replace(/\/+$/, '');
        const to = gym && base ? `${base}/academias/${encodeURIComponent(gym.slug)}/alunos?mp=${result}` : null;
        if (to) { res.writeHead(302, { Location: to, 'Cache-Control': 'no-store' }); return res.end(); }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p style="font:18px system-ui;padding:24px">${result === 'conectado' ? 'Conta do Mercado Pago conectada. Pode fechar esta página e voltar ao painel.' : 'Não deu para conectar a conta do Mercado Pago. Volte ao painel e tente de novo.'}</p>`);
      };
      if (q.get('error') || !entry || !gym || !q.get('code')) { saveDb(); return back('erro'); }
      const r = await exchangeCode(fetchImpl, cfg(), q.get('code'));
      if (!r.ok || !r.data?.access_token) {
        console.error('mercadopago: oauth exchange failed', gym.slug, r.status, r.data?.message || r.error || '');
        saveDb();
        return back('erro');
      }
      setConn(gym.id, connectionFrom(r.data, { key: key(), gymId: gym.id, now: now(), by: entry.userId }));
      saveDb();
      audit(req, 'academia.mercadopago.conectar', { user: { id: entry.userId }, msg: `${gym.slug}: vendedor ${r.data.user_id || '?'}` });
      back('conectado');
    },

    /* ---------- assinaturas (equipe) ---------- */
    'GET /api/academia/assinaturas': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      json(res, 200, { connection: { configured: cfg().ready, ...publicConnection(conn(ctx.gym.id), now()) }, students: students(ctx.gym.id).filter(s => s.status !== 'CANCELLED').map(s => view(ctx.gym.id, s)) });
    },

    'POST /api/academia/assinaturas': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const student = students(ctx.gym.id).find(s => s.id === String(body.studentId || ''));
      // O token do cartão vem dos campos seguros do Mercado Pago: uso único, nunca guardado nem logado.
      const cardTokenId = typeof body.cardToken === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(body.cardToken) ? body.cardToken : '';
      if (body.cardToken !== undefined && !cardTokenId) return json(res, 400, { error: 'cartão inválido, digite de novo', code: 'card' });
      // O Device ID do security.js tem uns 230 caracteres (letras, números e pontos).
      const deviceId = typeof body.deviceId === 'string' && /^[A-Za-z0-9_.:-]{8,512}$/.test(body.deviceId) ? body.deviceId : '';
      const out = await createFor(ctx.gym, student, ctx.user.id, { cardTokenId, deviceId });
      if (out.code !== 200) return json(res, out.code, { error: out.error, code: out.err });
      audit(req, 'academia.assinatura.criar', { user: ctx.user, msg: `${ctx.gym.slug}: ${student.id}` });
      json(res, 200, { ok: true, status: out.sub.status, initPoint: out.sub.status === 'pending' ? out.sub.initPoint : '', student: view(ctx.gym.id, student) });
    },

    'POST /api/academia/assinaturas/acao': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const status = ACTIONS[body.action];
      if (!status) return json(res, 400, { error: 'ação inválida', code: 'action' });
      const sub = currentSubscription(subs(ctx.gym.id), String(body.studentId || ''));
      if (!sub || !sub.preapprovalId) return json(res, 404, { error: 'esse aluno não tem assinatura', code: 'not-found' });
      const token = await tokenFor(ctx.gym.id);
      if (!token) return json(res, 409, { error: 'conecte a conta do Mercado Pago da academia de novo', code: 'not-connected' });
      const r = await mpRequest(fetchImpl, { method: 'PUT', path: `/preapproval/${encodeURIComponent(sub.preapprovalId)}`, token, body: { status: status === 'cancelled' ? 'cancelled' : status } });
      if (!r.ok) return json(res, 502, { error: 'O Mercado Pago recusou a mudança. Atualize e tente de novo.', code: 'mp' });
      replaceSub(ctx.gym.id, subscriptionFrom(sub, r.data || { status }, now()));
      saveDb();
      audit(req, 'academia.assinatura.' + body.action, { user: ctx.user, msg: `${ctx.gym.slug}: ${sub.studentId}` });
      json(res, 200, { ok: true, student: view(ctx.gym.id, students(ctx.gym.id).find(s => s.id === sub.studentId) || { id: sub.studentId }) });
    },

    'POST /api/academia/assinaturas/sincronizar': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      const out = await syncGym(ctx.gym);
      if (!out.ok) return json(res, 409, { error: 'conecte a conta do Mercado Pago da academia primeiro', code: out.code });
      json(res, 200, out);
    },

    // Troca o plano de um aluno. Com débito automático ativo ou pausado, o valor muda também no
    // Mercado Pago (a partir da próxima cobrança); se o Mercado Pago recusar, nada muda aqui.
    'POST /api/academia/alunos/plano': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const list = students(ctx.gym.id);
      const student = list.find(s => s.id === String(body.id || ''));
      if (!student || student.status === 'CANCELLED') return json(res, 404, { error: 'aluno não encontrado ou cancelado', code: 'not-found' });
      const planName = typeof body.planName === 'string' ? body.planName.trim() : '';
      const plan = planName ? (db().gymPlans?.[ctx.gym.id] || []).find(p => p.name === planName && p.active !== false) : null;
      if (planName && !plan) return json(res, 400, { error: 'escolha um plano ativo', code: 'plan' });
      const sub = currentSubscription(subs(ctx.gym.id), student.id);
      const live = sub && sub.preapprovalId && (sub.status === 'authorized' || sub.status === 'paused');
      if (live && !plan) return json(res, 409, { error: 'cancele o débito automático antes de tirar o plano desse aluno', code: 'live-subscription' });
      if (live && plan.priceCents !== sub.amountCents) {
        const token = await tokenFor(ctx.gym.id);
        if (!token) return json(res, 409, { error: 'conecte a conta do Mercado Pago da academia de novo', code: 'not-connected' });
        const r = await mpRequest(fetchImpl, { method: 'PUT', path: `/preapproval/${encodeURIComponent(sub.preapprovalId)}`, token, body: { auto_recurring: { transaction_amount: plan.priceCents / 100, currency_id: 'BRL' } } });
        if (!r.ok) return json(res, 502, { error: 'O Mercado Pago recusou o novo valor. Tente de novo.', code: 'mp' });
        replaceSub(ctx.gym.id, subscriptionFrom(sub, r.data?.id ? r.data : { ...r.data, auto_recurring: { transaction_amount: plan.priceCents / 100 } }, now()));
      }
      db().gymStudents = { ...(db().gymStudents || {}), [ctx.gym.id]: list.map(s => (s.id === student.id ? { ...s, planName, updatedAt: now() } : s)) };
      saveDb();
      audit(req, 'academia.aluno.plano', { user: ctx.user, msg: `${ctx.gym.slug}: ${student.id} -> ${planName || 'sem plano'}` });
      json(res, 200, { ok: true, debitUpdated: !!(live && plan && plan.priceCents !== sub.amountCents) });
    },

    // Cancela a matrícula e, se houver, o débito automático no Mercado Pago, nessa ordem: se o
    // Mercado Pago recusar, a matrícula continua como estava (o aluno não fica cancelado e cobrado).
    'POST /api/academia/alunos/cancelar': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const student = students(ctx.gym.id).find(s => s.id === String(body.id || ''));
      if (!student) return json(res, 404, { error: 'aluno não encontrado', code: 'not-found' });
      const sub = currentSubscription(subs(ctx.gym.id), student.id);
      const live = sub && sub.preapprovalId && ['authorized', 'paused', 'pending'].includes(sub.status);
      if (live) {
        const token = await tokenFor(ctx.gym.id);
        if (!token) return json(res, 409, { error: 'conecte a conta do Mercado Pago da academia de novo para cancelar o débito', code: 'not-connected' });
        const r = await mpRequest(fetchImpl, { method: 'PUT', path: `/preapproval/${encodeURIComponent(sub.preapprovalId)}`, token, body: { status: 'cancelled' } });
        if (!r.ok) return json(res, 502, { error: 'O Mercado Pago não cancelou o débito. A matrícula não foi cancelada. Tente de novo.', code: 'mp' });
        replaceSub(ctx.gym.id, subscriptionFrom(sub, r.data?.id ? r.data : { status: 'cancelled' }, now()));
      }
      const out = setStatus(students(ctx.gym.id), student.id, 'CANCELLED', { now: now() });
      db().gymStudents = { ...(db().gymStudents || {}), [ctx.gym.id]: out.students };
      saveDb();
      audit(req, 'academia.aluno.cancelar', { user: ctx.user, msg: `${ctx.gym.slug}: ${student.id}${live ? ' (débito cancelado)' : ''}` });
      json(res, 200, { ok: true, debitCancelled: !!live });
    },

    /* ---------- o próprio aluno, no app ---------- */
    'GET /api/academia/minha-assinatura': async (req, res) => {
      const user = readSession(req);
      if (!user) return json(res, 401, { error: 'not signed in' });
      const gym = gymBySlug(req);
      if (!gym) return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      const student = students(gym.id).find(s => lower(s.email) === lower(user.email) && s.status !== 'CANCELLED');
      if (!student) return json(res, 200, { student: false });
      json(res, 200, { student: true, available: cfg().ready && !!conn(gym.id) && !conn(gym.id).needsReauth, ...view(gym.id, student) });
    },

    'POST /api/academia/minha-assinatura': async (req, res) => {
      const user = readSession(req);
      if (!user) return json(res, 401, { error: 'not signed in' });
      const gym = gymBySlug(req);
      if (!gym) return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      const student = students(gym.id).find(s => lower(s.email) === lower(user.email) && s.status !== 'CANCELLED');
      const out = await createFor(gym, student, user.id);
      if (out.code !== 200) return json(res, out.code, { error: out.error, code: out.err });
      json(res, 200, { ok: true, initPoint: out.sub.initPoint });
    },

    // Para onde o Mercado Pago manda o aluno depois do cartão: confere a assinatura e diz o que houve.
    'GET /api/mp/assinatura/retorno': async (req, res) => {
      const q = new URL(req.url, 'http://x').searchParams;
      const gym = gymBySlug(req);
      const preId = q.get('preapproval_id') || '';
      let msg = 'Pronto. Se o cartão foi aceito, o débito automático já está ativo. Pode voltar ao app.';
      if (gym && preId) {
        const sub = findSub(gym.id, { preapprovalId: preId });
        const token = sub ? await tokenFor(gym.id) : null;
        if (sub && token) {
          const out = await syncOne(gym.id, token, sub);
          saveDb();
          const now2 = findSub(gym.id, { preapprovalId: preId });
          if (out.ok && now2?.status === 'authorized') msg = 'Débito automático ativado. A mensalidade será cobrada todo mês no cartão. Pode voltar ao app.';
          else if (out.ok && now2?.status === 'pending') msg = 'O cartão ainda não foi confirmado. Se fechou a página antes de terminar, peça um novo link na recepção ou no app.';
        }
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(gym?.name || 'Academia')}</title><body style="font:18px/1.5 system-ui;padding:28px;max-width:520px;margin:auto"><h1 style="font-size:22px">${esc(gym?.name || 'Academia')}</h1><p>${esc(msg)}</p></body>`);
    },

    /* ---------- notificações do Mercado Pago ---------- */
    // Confere a assinatura (x-signature) e SEMPRE busca o recurso no Mercado Pago com o token da
    // academia dona dele: o corpo da notificação nunca é tomado como verdade.
    'POST /api/mp/webhook': async (req, res) => {
      const body = await readBody(req).catch(() => null) || {};
      const { topic, dataId, sellerId } = readNotification(req.url, body);
      const c = cfg();
      if (c.webhookSecret && !verifySignature({ secret: c.webhookSecret, xSignature: req.headers?.['x-signature'], xRequestId: req.headers?.['x-request-id'], dataId })) {
        return json(res, 401, { error: 'invalid signature' });
      }
      if (!dataId) return json(res, 200, { ok: true, ignored: 'no-id' });
      const gymId = Object.entries(db().gymMp || {}).find(([, v]) => v?.userId && v.userId === sellerId)?.[0];
      if (!gymId) return json(res, 200, { ok: true, ignored: 'unknown-seller' });
      const token = await tokenFor(gymId);
      if (!token) return json(res, 200, { ok: true, ignored: 'not-connected' });
      let charged = null;
      if (topic === 'subscription_preapproval') {
        const r = await mpRequest(fetchImpl, { path: `/preapproval/${encodeURIComponent(dataId)}`, token });
        if (!r.ok) return json(res, r.status === 404 ? 200 : 500, { ok: false });
        const sub = findSub(gymId, { preapprovalId: r.data?.id, externalReference: r.data?.external_reference });
        if (sub) replaceSub(gymId, subscriptionFrom(sub, r.data, now()));
      } else if (topic === 'subscription_authorized_payment') {
        const r = await mpRequest(fetchImpl, { path: `/authorized_payments/${encodeURIComponent(dataId)}`, token });
        if (!r.ok) return json(res, r.status === 404 ? 200 : 500, { ok: false });
        const sub = findSub(gymId, { preapprovalId: r.data?.preapproval_id });
        if (sub && r.data?.payment?.status === 'approved') charged = recordCharge(gymId, sub, { paymentId: r.data.payment.id, amount: r.data.transaction_amount, dateIso: r.data.debit_date || r.data.date_created });
      } else if (topic === 'payment') {
        const r = await mpRequest(fetchImpl, { path: `/v1/payments/${encodeURIComponent(dataId)}`, token });
        if (!r.ok) return json(res, r.status === 404 ? 200 : 500, { ok: false });
        const p = r.data || {};
        const preId = p.metadata?.preapproval_id || p.point_of_interaction?.transaction_data?.subscription_id || '';
        const sub = findSub(gymId, { preapprovalId: preId, externalReference: p.external_reference });
        if (sub && p.status === 'approved') charged = recordCharge(gymId, sub, { paymentId: p.id, amount: p.transaction_amount, dateIso: p.date_approved || p.date_created });
      }
      saveDb();
      if (charged) audit(req, 'academia.assinatura.cobranca', { user: { id: 'mercadopago' }, msg: `${gymId}: ${charged.studentId} ${charged.period}` });
      json(res, 200, { ok: true });
    }
  };
}
