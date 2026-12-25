/* Rotas da equipe da academia (/api/academia/equipe). Quem pode mexer está em gyms/staff-rules.js.
 * A lista fica no próprio registro da academia (db.gyms[].staff), salva pelo saveDb. Quem ainda não
 * tem conta fica como convite (db.gyms[].staffInvites, { email, role, at }): faz o primeiro acesso
 * pelo app da academia com esse e-mail e a função vem junto (gyms/signup-gate.js claimStaffInvites). */
import { ROLES, canManageGym } from './access.js';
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
  const saveStaff = (gymId, staff, staffInvites) => {
    db().gyms = db().gyms.map(g => (g.id === gymId ? { ...g, staff, ...(staffInvites ? { staffInvites } : {}) } : g));
    saveDb();
  };

  return {
    'GET /api/academia/equipe': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      json(res, 200, {
        staff: (ctx.gym.staff || []).map(s => ({ userId: s.userId, role: s.role, name: nameOf(s.userId) })),
        invites: (ctx.gym.staffInvites || []).map(i => ({ email: i.email, role: i.role, at: i.at }))
      });
    },

    'POST /api/academia/equipe': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const role = body.role;
      if (!ROLES.includes(role)) return json(res, 400, { error: 'função inválida', code: 'role' });
      if (!canChangeStaff({ actor: ctx.user, gym: ctx.gym, isAdmin, action: 'add', targetRole: role })) {
        return json(res, 403, { error: 'você não pode dar essa função', code: 'forbidden' });
      }
      const email = normalizeEmail(body.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(res, 400, { error: 'e-mail inválido', code: 'email' });
      const target = findUserByEmail(db().users, email);
      const invites = (ctx.gym.staffInvites || []).filter(i => normalizeEmail(i.email) !== email);
      if (!target) {
        // Sem conta ainda: fica o convite, e o primeiro acesso pelo app da academia dá a função.
        saveStaff(ctx.gym.id, ctx.gym.staff || [], [...invites, { email, role, at: new Date().toISOString() }]);
        audit(req, 'academia.equipe.convidar', { user: ctx.user, msg: `${ctx.gym.slug}: ${email} como ${role}` });
        return json(res, 200, { ok: true, invite: { email, role } });
      }
      const rest = (ctx.gym.staff || []).filter(s => s.userId !== target.id);
      saveStaff(ctx.gym.id, [...rest, { userId: target.id, role }], invites);
      audit(req, 'academia.equipe.adicionar', { user: ctx.user, msg: `${ctx.gym.slug}: ${normalizeEmail(body.email)} como ${role}` });
      json(res, 200, { ok: true, staff: { userId: target.id, role, name: target.name } });
    },

    'POST /api/academia/equipe/remover': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      if (typeof body.email === 'string' && !body.userId) {
        const email = normalizeEmail(body.email);
        const invite = (ctx.gym.staffInvites || []).find(i => normalizeEmail(i.email) === email);
        if (!invite) return json(res, 404, { error: 'esse convite não existe', code: 'not-found' });
        if (!canChangeStaff({ actor: ctx.user, gym: ctx.gym, isAdmin, action: 'remove', targetRole: invite.role })) {
          return json(res, 403, { error: 'você não pode remover essa pessoa', code: 'forbidden' });
        }
        saveStaff(ctx.gym.id, ctx.gym.staff || [], (ctx.gym.staffInvites || []).filter(i => normalizeEmail(i.email) !== email));
        audit(req, 'academia.equipe.remover', { user: ctx.user, msg: `${ctx.gym.slug}: convite ${email}` });
        return json(res, 200, { ok: true });
      }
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
