/* Rotas da catraca (/api/academia/catraca). A recepção informa o aluno, ou lê o QR do passe dele,
 * e o sistema decide. Toda a equipe pode registrar entradas. Regra em gyms/access-control.js,
 * passe em gyms/entry-pass.js. Dados em db.gymEntries[gymId].
 * GET /api/academia/passe é do aluno: o QR que ele mostra, se o e-mail da conta for de um aluno da academia. */
import crypto from 'node:crypto';
import { canManageGym } from './access.js';
import { decideEntry, recordEntry, currentPeriodUtc } from './access-control.js';
import { issuePass, checkPass, PASS_REFRESH_SEC } from './entry-pass.js';

const lower = v => (typeof v === 'string' ? v.trim().toLowerCase() : '');
// Quantas entradas recentes conferir para recusar o mesmo passe duas vezes: um passe vale 60 s.
const REUSE_LOOKBACK = 200;

export function turnstileRoutes({ json, readBody, readSession, isAdmin, audit, db, saveDb, secret, now = Date.now }) {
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
  const studentsOf = gymId => db().gymStudents?.[gymId] || [];
  const verdictFor = (gymId, student, at) => decideEntry({ student, payments: db().gymPayments?.[gymId] || [], period: currentPeriodUtc(at) });

  // Quem é o aluno na leitura do QR: o passe tem de ser desta academia, válido e ainda não usado.
  const fromQr = (gym, qr, at) => {
    const pass = checkPass({ secret, gymId: gym.id, token: qr, nowMs: at });
    const student = pass.studentId ? studentsOf(gym.id).find(s => s.id === pass.studentId) || null : null;
    if (!pass.ok) return { student, studentId: pass.studentId || '', verdict: { allowed: false, reason: pass.reason } };
    const used = history(gym.id).slice(-REUSE_LOOKBACK).some(e => e.nonce === pass.nonce);
    if (used) return { student, studentId: pass.studentId, verdict: { allowed: false, reason: 'reused-qr' } };
    return { student, studentId: pass.studentId, nonce: pass.nonce, verdict: verdictFor(gym.id, student, at) };
  };

  return {
    // O passe do aluno logado: o QR (que o app troca a cada PASS_REFRESH_SEC) e se a entrada seria
    // liberada agora, para o app avisar antes de ele chegar à catraca.
    'GET /api/academia/passe': async (req, res) => {
      const user = readSession(req);
      if (!user) return json(res, 401, { error: 'not signed in' });
      const gym = gymFor(req);
      if (!gym) return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      const email = lower(user.email);
      const mine = email ? studentsOf(gym.id).filter(s => lower(s.email) === email) : [];
      const student = mine.find(s => s.status !== 'CANCELLED') || mine[0] || null;
      if (!student) return json(res, 404, { error: 'Esta conta não é de um aluno desta academia.', code: 'not-student' });
      const at = now();
      const { token, expiresAt } = issuePass({ secret, gymId: gym.id, studentId: student.id, nowMs: at });
      json(res, 200, { token, expiresAt, refreshSec: PASS_REFRESH_SEC, name: student.name || '', access: verdictFor(gym.id, student, at) });
    },

    'GET /api/academia/catraca': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      json(res, 200, { entries: history(ctx.gym.id).slice(-50).reverse() });
    },

    'POST /api/academia/catraca/entrada': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const at = now();
      const qr = typeof body.qr === 'string' && body.qr.trim() ? body.qr.trim().slice(0, 200) : '';
      let studentId, student, verdict, nonce;
      if (qr) ({ studentId, student, verdict, nonce } = fromQr(ctx.gym, qr, at));
      else {
        studentId = typeof body.studentId === 'string' ? body.studentId : '';
        student = studentsOf(ctx.gym.id).find(s => s.id === studentId) || null;
        verdict = verdictFor(ctx.gym.id, student, at);
      }
      const entry = { id: 'en_' + crypto.randomBytes(6).toString('hex'), studentId, name: student?.name || '', at, ...verdict, ...(qr ? { via: 'qr' } : {}), ...(nonce ? { nonce } : {}) };
      db().gymEntries = { ...(db().gymEntries || {}), [ctx.gym.id]: recordEntry(history(ctx.gym.id), entry) };
      saveDb();
      audit(req, 'academia.catraca.entrada', { user: ctx.user, msg: `${ctx.gym.slug}: ${studentId} ${verdict.allowed ? 'liberado' : verdict.reason}` });
      json(res, 200, { ok: true, entry });
    }
  };
}
