/* Rotas da equipe da academia (/api/academia/equipe). Quem pode mexer está em gyms/staff-rules.js.
 * A lista fica no próprio registro da academia (db.gyms[].staff), salva pelo saveDb. */
import { canManageGym } from './access.js';
import { canChangeStaff, findUserByEmail, normalizeEmail } from './staff-rules.js';

export function staffRoutes({ json, readBody, readSession, isAdmin, audit, db, saveDb }) {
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
  const nameOf = uid => db().users.find(u => u.id === uid)?.name || 'Sem nome';
  const saveStaff = (gymId, staff) => {
    db().gyms = db().gyms.map(g => (g.id === gymId ? { ...g, staff } : g));
    saveDb();
  };

  return {
    'GET /api/academia/equipe': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      json(res, 200, { staff: (ctx.gym.staff || []).map(s => ({ userId: s.userId, role: s.role, name: nameOf(s.userId) })) });
    },

    'POST /api/academia/equipe': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const role = body.role;
      if (role !== 'manager' && role !== 'reception') return json(res, 400, { error: 'função inválida', code: 'role' });
      if (!canChangeStaff({ actor: ctx.user, gym: ctx.gym, isAdmin, action: 'add', targetRole: role })) {
        return json(res, 403, { error: 'você não pode dar essa função', code: 'forbidden' });
      }
      const target = findUserByEmail(db().users, body.email);
      if (!target) return json(res, 404, { error: 'não há conta com esse e-mail. A pessoa precisa criar a conta primeiro.', code: 'no-account' });
      const rest = (ctx.gym.staff || []).filter(s => s.userId !== target.id);
      saveStaff(ctx.gym.id, [...rest, { userId: target.id, role }]);
      audit(req, 'academia.equipe.adicionar', { user: ctx.user, msg: `${ctx.gym.slug}: ${normalizeEmail(body.email)} como ${role}` });
      json(res, 200, { ok: true, staff: { userId: target.id, role, name: target.name } });
    },

    'POST /api/academia/equipe/remover': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const row = (ctx.gym.staff || []).find(s => s.userId === body.userId);
      if (!row) return json(res, 404, { error: 'essa pessoa não está na equipe', code: 'not-found' });
      if (!canChangeStaff({ actor: ctx.user, gym: ctx.gym, isAdmin, action: 'remove', targetRole: row.role })) {
        return json(res, 403, { error: 'você não pode remover essa pessoa', code: 'forbidden' });
      }
      saveStaff(ctx.gym.id, (ctx.gym.staff || []).filter(s => s.userId !== body.userId));
      audit(req, 'academia.equipe.remover', { user: ctx.user, msg: `${ctx.gym.slug}: ${nameOf(body.userId)}` });
      json(res, 200, { ok: true });
    }
  };
}
