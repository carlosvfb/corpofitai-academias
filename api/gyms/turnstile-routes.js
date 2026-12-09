/* Rotas da catraca (/api/academia/catraca). A recepção informa o aluno e o sistema decide.
 * Toda a equipe pode registrar entradas. Regra em gyms/access-control.js. Dados em db.gymEntries[gymId]. */
import crypto from 'node:crypto';
import { canManageGym } from './access.js';
import { decideEntry, recordEntry, currentPeriodUtc } from './access-control.js';

export function turnstileRoutes({ json, readBody, readSession, isAdmin, audit, db, saveDb, now = Date.now }) {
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
  const history = gymId => db().gymEntries?.[gymId] || [];

  return {
    'GET /api/academia/catraca': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      json(res, 200, { entries: history(ctx.gym.id).slice(-50).reverse() });
    },

    'POST /api/academia/catraca/entrada': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const studentId = typeof body.studentId === 'string' ? body.studentId : '';
      const student = (db().gymStudents?.[ctx.gym.id] || []).find(s => s.id === studentId) || null;
      const at = now();
      const verdict = decideEntry({
        student,
        payments: db().gymPayments?.[ctx.gym.id] || [],
        period: currentPeriodUtc(at)
      });
      const entry = { id: 'en_' + crypto.randomBytes(6).toString('hex'), studentId, name: student?.name || '', at, ...verdict };
      db().gymEntries = { ...(db().gymEntries || {}), [ctx.gym.id]: recordEntry(history(ctx.gym.id), entry) };
      saveDb();
      audit(req, 'academia.catraca.entrada', { user: ctx.user, msg: `${ctx.gym.slug}: ${studentId} ${verdict.allowed ? 'liberado' : verdict.reason}` });
      json(res, 200, { ok: true, entry });
    }
  };
}
