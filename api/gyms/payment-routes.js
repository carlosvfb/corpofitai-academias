/* Rotas das mensalidades da academia (/api/academia/mensalidades). Mesma regra de acesso da área
 * de alunos (gyms/access.js). Dados em db.gymPayments[gymId]. */
import crypto from 'node:crypto';
import { canManageGym, staffRole } from './access.js';
import { currentPeriodUtc, statusAfterPayment } from './access-control.js';
import { parsePayment, addPayment, periodStatus } from './payments.js';

export function paymentRoutes({ json, readBody, readSession, isAdmin, audit, db, saveDb, now = Date.now }) {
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
  const students = gymId => db().gymStudents?.[gymId] || [];
  const payments = gymId => db().gymPayments?.[gymId] || [];

  return {
    'GET /api/academia/mensalidades': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const period = new URL(req.url, 'http://x').searchParams.get('period') || '';
      const list = payments(ctx.gym.id);
      const shown = period ? list.filter(p => p.period === period) : list;
      json(res, 200, {
        payments: shown,
        status: period ? periodStatus(students(ctx.gym.id), list, period) : []
      });
    },

    'POST /api/academia/mensalidades': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      // Pagamento à mão (dinheiro, Pix, maquininha) libera a catraca: só o gerente registra.
      if (!isAdmin(ctx.user) && staffRole(ctx.gym, ctx.user.id) !== 'manager') {
        return json(res, 403, { error: 'só o gerente registra pagamento à mão. A recepção cadastra o cartão do aluno em Alunos.', code: 'manager-only' });
      }
      const parsed = parsePayment(await readBody(req) || {});
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      const student = students(ctx.gym.id).find(s => s.id === parsed.value.studentId);
      if (!student) return json(res, 404, { error: 'aluno não encontrado', code: 'student' });
      try {
        const out = addPayment(payments(ctx.gym.id), parsed.value, { id: 'p_' + crypto.randomBytes(8).toString('hex'), now: now() });
        db().gymPayments = { ...(db().gymPayments || {}), [ctx.gym.id]: out.payments };
        const nextStatus = statusAfterPayment(student, parsed.value.period, currentPeriodUtc(now()));
        if (nextStatus) db().gymStudents = { ...(db().gymStudents || {}), [ctx.gym.id]: students(ctx.gym.id).map(s => (s.id === student.id ? { ...s, status: nextStatus, updatedAt: now() } : s)) };
        saveDb();
        audit(req, 'academia.mensalidade.registrar', { user: ctx.user, msg: `${ctx.gym.slug}: ${student.name} ${parsed.value.period}` });
        json(res, 200, { ok: true, payment: out.payment, activated: !!nextStatus });
      } catch (err) { json(res, 400, { error: err.message, code: err.code }); }
    }
  };
}
