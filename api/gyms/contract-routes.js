/* Rotas do contrato da academia.
 * Painel (equipe): GET /api/academia/contrato lê o texto e quem aceitou; POST (só o gerente) salva.
 * App (aluno): GET /api/academia/meu-contrato diz se há contrato a aceitar; POST .../aceitar aceita.
 * Regras em gyms/contract.js. Professores e equipe não aceitam: o contrato é do aluno. */
import { canManageGym } from './access.js';
import { isGymManager } from './plan-routes.js';
import { parseContractText, nextContract, withHistory, contractOf, hasAccepted, lastAccept, recordAccept, proofFor } from './contract.js';

const lower = v => (typeof v === 'string' ? v.trim().toLowerCase() : '');
// O IP de quem aceitou: o que o proxy da frente (Vercel, nginx) escreve, senão o socket.
const ipOf = req => String(req.headers?.['x-real-ip'] || '').trim()
  || String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim()
  || String(req.socket?.remoteAddress || '');

export function contractRoutes({ json, readBody, readSession, isAdmin, audit, db, saveDb, now = Date.now }) {
  const gymFor = req => {
    const slug = new URL(req.url, 'http://x').searchParams.get('gym') || '';
    return (db().gyms || []).find(g => g.slug === slug) || null;
  };
  const accepts = gymId => db().gymContractAccepts?.[gymId] || [];
  const students = gymId => db().gymStudents?.[gymId] || [];
  const staffGuard = (req, res) => {
    const user = readSession(req);
    if (!user) { json(res, 401, { error: 'not signed in' }); return null; }
    const gym = gymFor(req);
    if (!gym) { json(res, 404, { error: 'academia não encontrada', code: 'not-found' }); return null; }
    if (!canManageGym({ user, gym, isAdmin })) { json(res, 403, { error: 'forbidden' }); return null; }
    return { user, gym };
  };
  // O aluno da conta logada nesta academia (pelo e-mail, como o passe da catraca).
  const studentGuard = (req, res) => {
    const user = readSession(req);
    if (!user) { json(res, 401, { error: 'not signed in' }); return null; }
    const gym = gymFor(req);
    if (!gym || gym.status === 'paused') { json(res, 404, { error: 'academia não encontrada', code: 'not-found' }); return null; }
    const email = lower(user.email);
    const student = email ? students(gym.id).find(s => s.status !== 'CANCELLED' && lower(s.email) === email) : null;
    return { user, gym, student: student || null };
  };

  return {
    'GET /api/academia/contrato': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      const contract = contractOf(ctx.gym);
      const list = accepts(ctx.gym.id);
      const rows = students(ctx.gym.id).filter(s => s.status !== 'CANCELLED').map(s => {
        const last = lastAccept(list, s.id);
        return { id: s.id, name: s.name || '', email: s.email || '', version: last?.version || 0, at: last?.at || 0 };
      });
      json(res, 200, { contract, students: rows });
    },

    'POST /api/academia/contrato': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      if (!isGymManager({ user: ctx.user, gym: ctx.gym, isAdmin })) return json(res, 403, { error: 'só o gerente muda o contrato', code: 'forbidden' });
      const parsed = parseContractText(await readBody(req) || {});
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      const contract = nextContract(contractOf(ctx.gym), parsed.value, now());
      db().gyms = db().gyms.map(g => (g.id === ctx.gym.id ? { ...g, contract, contractHistory: withHistory(g.contractHistory, contract) } : g));
      saveDb();
      audit(req, 'academia.contrato', { user: ctx.user, msg: `${ctx.gym.slug}: ${contract ? 'versão ' + contract.version : 'sem contrato'}` });
      json(res, 200, { ok: true, contract });
    },

    // O comprovante de um aluno, para imprimir ou guardar: cada aceite, de onde veio e o texto aceito.
    'GET /api/academia/contrato/comprovante': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      const studentId = new URL(req.url, 'http://x').searchParams.get('aluno') || '';
      const student = students(ctx.gym.id).find(s => s.id === studentId);
      if (!student) return json(res, 404, { error: 'aluno não encontrado', code: 'not-found' });
      audit(req, 'academia.contrato.comprovante', { user: ctx.user, msg: `${ctx.gym.slug}: ${student.id}` });
      json(res, 200, { gym: { name: ctx.gym.name || '', slug: ctx.gym.slug }, student: { id: student.id, name: student.name || '', email: student.email || '' }, accepts: proofFor({ gym: ctx.gym, accepts: accepts(ctx.gym.id), studentId }) });
    },

    // O app pergunta ao abrir. Sem contrato, ou quem não é aluno (professor, equipe): nada a aceitar.
    'GET /api/academia/meu-contrato': async (req, res) => {
      const ctx = studentGuard(req, res);
      if (!ctx) return;
      const contract = contractOf(ctx.gym);
      if (!contract || !ctx.student) return json(res, 200, { pending: false });
      if (hasAccepted(contract, accepts(ctx.gym.id), ctx.student.id)) return json(res, 200, { pending: false, version: contract.version });
      json(res, 200, { pending: true, version: contract.version, text: contract.text, updatedAt: contract.updatedAt, gymName: ctx.gym.name || '' });
    },

    'POST /api/academia/meu-contrato/aceitar': async (req, res) => {
      const ctx = studentGuard(req, res);
      if (!ctx) return;
      if (!ctx.student) return json(res, 403, { error: 'Esta conta não é de um aluno desta academia.', code: 'not-student' });
      const contract = contractOf(ctx.gym);
      if (!contract) return json(res, 409, { error: 'esta academia não tem contrato', code: 'no-contract' });
      const body = await readBody(req) || {};
      // O aluno aceita o texto que leu: se a academia mudou o contrato no meio, ele lê o novo antes.
      if (body.version !== contract.version) return json(res, 409, { error: 'o contrato mudou, leia a versão nova', code: 'stale' });
      const at = now();
      db().gymContractAccepts = { ...(db().gymContractAccepts || {}), [ctx.gym.id]: recordAccept(accepts(ctx.gym.id), { contract, student: ctx.student, at, origin: { ip: ipOf(req), userAgent: req.headers?.['user-agent'], app: body.app } }) };
      saveDb();
      audit(req, 'academia.contrato.aceite', { user: ctx.user, msg: `${ctx.gym.slug}: ${ctx.student.id} aceitou a versão ${contract.version}` });
      json(res, 200, { ok: true, version: contract.version, at });
    }
  };
}
