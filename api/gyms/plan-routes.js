/* Rotas dos planos da academia (/api/academia/planos). Qualquer membro da equipe lê; só o gerente
 * (ou admin do servidor) cria e ativa/desativa. Dados em db.gymPlans[gymId]. */
import crypto from 'node:crypto';
import { canManageGym } from './access.js';
import { parsePlan, addPlan, setPlanActive } from './plans.js';

export function isGymManager({ user, gym, isAdmin }) {
  if (isAdmin(user)) return true;
  const mine = (gym.staff || []).find(s => s.userId === user.id);
  return !!mine && mine.role === 'manager';
}

export function planRoutes({ json, readBody, readSession, isAdmin, audit, db, saveDb, now = Date.now }) {
  const gymFor = req => {
    const slug = new URL(req.url, 'http://x').searchParams.get('gym') || '';
    return db().gyms.find(g => g.slug === slug) || null;
  };
  const guard = (req, res) => {
    const user = readSession(req);
    if (!user) { json(res, 401, { error: 'not signed in' }); return null; }
    const gym = gymFor(req);
    if (!gym) { json(res, 404, { error: 'academia não encontrada', code: 'not-found' }); return null; }
    if (!canManageGym({ user, gym, isAdmin })) { json(res, 403, { error: 'forbidden' }); return null; }
    return { user, gym };
  };
  const plans = gymId => db().gymPlans?.[gymId] || [];
  const savePlans = (gymId, list) => {
    db().gymPlans = { ...(db().gymPlans || {}), [gymId]: list };
    saveDb();
  };

  return {
    'GET /api/academia/planos': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      json(res, 200, { plans: plans(ctx.gym.id) });
    },

    'POST /api/academia/planos': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      if (!isGymManager({ user: ctx.user, gym: ctx.gym, isAdmin })) return json(res, 403, { error: 'só o gerente cria planos', code: 'forbidden' });
      const parsed = parsePlan(await readBody(req) || {});
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      try {
        const out = addPlan(plans(ctx.gym.id), parsed.value, { id: 'pl_' + crypto.randomBytes(6).toString('hex'), now: now() });
        savePlans(ctx.gym.id, out.plans);
        audit(req, 'academia.plano.criar', { user: ctx.user, msg: `${ctx.gym.slug}: ${parsed.value.name}` });
        json(res, 200, { ok: true, plan: out.plan });
      } catch (err) { json(res, 400, { error: err.message, code: err.code }); }
    },

    'POST /api/academia/planos/ativar': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      if (!isGymManager({ user: ctx.user, gym: ctx.gym, isAdmin })) return json(res, 403, { error: 'só o gerente altera planos', code: 'forbidden' });
      const body = await readBody(req) || {};
      try {
        savePlans(ctx.gym.id, setPlanActive(plans(ctx.gym.id), body.id, body.active !== false));
        audit(req, 'academia.plano.alterar', { user: ctx.user, msg: `${ctx.gym.slug}: ${body.id} ativo=${body.active !== false}` });
        json(res, 200, { ok: true });
      } catch (err) { json(res, 404, { error: err.message, code: err.code }); }
    }
  };
}
