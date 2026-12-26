/* Rotas da área da academia (/api/academia/...): alunos e situação. Quem acessa é admin do
 * servidor ou a equipe da própria academia (gyms/access.js). Dados em db.gymStudents[gymId]. */
import crypto from 'node:crypto';
import { canManageGym } from './access.js';
import { currentPeriodUtc, paidFor, canSetActive } from './access-control.js';
import { appendEvent, changedFields } from './contract-events.js';
import { parseStudent, addStudent, setStatus, canRejoin, parseMinorInfo, setMinorInfo, editStudent } from './students.js';

export function academyRoutes({ json, readBody, readSession, isAdmin, audit, db, saveDb, now = Date.now }) {
  const newId = prefix => prefix + crypto.randomBytes(8).toString('hex');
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
  const bucket = gymId => (db().gymStudents?.[gymId] || []);
  const store = (gymId, students) => {
    db().gymStudents = { ...(db().gymStudents || {}), [gymId]: students };
    saveDb();
  };

  return {
    'GET /api/academia/alunos': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const pays = db().gymPayments?.[ctx.gym.id] || [];
      const period = currentPeriodUtc(now());
      json(res, 200, { students: bucket(ctx.gym.id).map(s => ({ ...s, paidThisMonth: paidFor(pays, s.id, period) })) });
    },

    'POST /api/academia/alunos': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const parsed = parseStudent(await readBody(req) || {}, { now: now() });
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      try {
        const out = addStudent(bucket(ctx.gym.id), parsed.value, { id: newId('a_'), now: now() });
        appendEvent(db(), ctx.gym.id, { type: 'student-data', at: now(), studentId: out.student.id, actor: { kind: 'staff', id: ctx.user.id, name: ctx.user.name || ctx.user.email || '' }, detail: `cadastro: ${changedFields({}, out.student)}` });
        store(ctx.gym.id, out.students);
        audit(req, 'academia.aluno.create', { user: ctx.user, msg: `${ctx.gym.slug}: ${out.student.name}` });
        json(res, 200, { ok: true, student: out.student });
      } catch (err) { json(res, 400, { error: err.message, code: err.code }); }
    },

    'POST /api/academia/alunos/status': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      // Rematrícula: o cancelado volta como matriculado e fica ativo quando pagar o mês.
      const target = bucket(ctx.gym.id).find(s => s.id === String(body.id || ''));
      if (target?.status === 'CANCELLED' && String(body.status) !== 'ENROLLED') return json(res, 409, { error: 'aluno cancelado volta pela rematrícula', code: 'rejoin-only' });
      if (target?.status === 'CANCELLED' && !canRejoin(bucket(ctx.gym.id), target.id)) return json(res, 409, { error: 'já existe outro aluno em uso com esse e-mail', code: 'email-taken' });
      // Ninguém ativa à mão: o aluno fica ativo quando o pagamento do mês entra.
      if (String(body.status) === 'ACTIVE' && !canSetActive(db().gymPayments?.[ctx.gym.id] || [], String(body.id || ''), currentPeriodUtc(now()))) {
        return json(res, 409, { error: 'o aluno fica ativo sozinho quando o pagamento do mês entra (cartão ou Mensalidades)', code: 'needs-payment' });
      }
      // Cancelar a matrícula com débito automático ligado deixaria o aluno sendo cobrado.
      if (String(body.status) === 'CANCELLED' && (db().gymSubscriptions?.[ctx.gym.id] || []).some(s => s.studentId === String(body.id || '') && (s.status === 'authorized' || s.status === 'paused'))) {
        return json(res, 409, { error: 'cancele o débito automático desse aluno antes de cancelar a matrícula', code: 'live-subscription' });
      }
      try {
        const out = setStatus(bucket(ctx.gym.id), String(body.id || ''), String(body.status || ''), { now: now() });
        store(ctx.gym.id, out.students);
        audit(req, 'academia.aluno.status', { user: ctx.user, msg: `${ctx.gym.slug}: ${out.student.name} → ${out.student.status}` });
        json(res, 200, { ok: true, student: out.student });
      } catch (err) { json(res, err.code === 'not-found' ? 404 : 400, { error: err.message, code: err.code }); }
    },

    // Nome, e-mail, telefone e nascimento de um aluno já cadastrado (o plano vai por /alunos/plano).
    'POST /api/academia/alunos/editar': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const parsed = parseStudent(body, { now: now() });
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      try {
        const before = bucket(ctx.gym.id).find(s => s.id === String(body.id || ''));
        const out = editStudent(bucket(ctx.gym.id), String(body.id || ''), parsed.value, { now: now() });
        const changed = changedFields(before, out.student);
        if (changed) appendEvent(db(), ctx.gym.id, { type: 'student-data', at: now(), studentId: out.student.id, actor: { kind: 'staff', id: ctx.user.id, name: ctx.user.name || ctx.user.email || '' }, detail: `mudou: ${changed}` });
        store(ctx.gym.id, out.students);
        audit(req, 'academia.aluno.editar', { user: ctx.user, msg: `${ctx.gym.slug}: ${out.student.id}` });
        json(res, 200, { ok: true, student: out.student });
      } catch (err) { json(res, err.code === 'not-found' ? 404 : 400, { error: err.message, code: err.code }); }
    },

    // Data de nascimento e responsável de um aluno já cadastrado (menor de idade precisa de responsável).
    'POST /api/academia/alunos/responsavel': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const parsed = parseMinorInfo(body, { now: now() });
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      try {
        const out = setMinorInfo(bucket(ctx.gym.id), String(body.id || ''), parsed.value, { now: now() });
        store(ctx.gym.id, out.students);
        audit(req, 'academia.aluno.responsavel', { user: ctx.user, msg: `${ctx.gym.slug}: ${out.student.name}${out.student.guardian ? ' (menor, responsável cadastrado)' : ''}` });
        json(res, 200, { ok: true, student: out.student });
      } catch (err) { json(res, err.code === 'not-found' ? 404 : 400, { error: err.message, code: err.code }); }
    }
  };
}
