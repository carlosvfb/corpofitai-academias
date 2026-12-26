/* Rotas do contrato da academia.
 * Painel (equipe): GET /api/academia/contrato lê o texto e quem aceitou; POST (só o gerente) salva.
 * App (aluno): GET /api/academia/meu-contrato diz se há contrato a aceitar; POST .../aceitar aceita.
 * Regras em gyms/contract.js. Professores e equipe não aceitam: o contrato é do aluno. */
import { canManageGym } from './access.js';
import { isGymManager } from './plan-routes.js';
import { renderContract, parseContractText, nextContract, withHistory, contractOf, hasAccepted, lastAccept, recordAccept, proofFor, parseGuardian, lastConsent, recordConsent } from './contract.js';
import { isMinor } from './students.js';
import { parseSignedUpload, signedOf } from './signed-contracts.js';
import { appendEvent, eventsFor, hasEvent, verifyChain } from './contract-events.js';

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
  const consents = gymId => db().gymConsents?.[gymId] || [];
  const signed = gymId => db().gymSignedContracts?.[gymId] || [];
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
        const health = lastConsent(consents(ctx.gym.id), s.id);
        const files = signedOf(signed(ctx.gym.id), s.id);
        return { id: s.id, name: s.name || '', email: s.email || '', cpf: s.cpf || '', phone: s.phone || '', cep: s.cep || '', street: s.street || '', number: s.number || '', complement: s.complement || '', city: s.city || '', state: s.state || '', version: last?.version || 0, at: last?.at || 0, by: last?.by || '', minor: isMinor(s, now()), guardianName: s.guardian?.name || '', health: health ? (health.granted ? 'granted' : 'denied') : 'none', signed: files.length ? { count: files.length, at: files[0].at, pathname: files[0].pathname, fileName: files[0].fileName } : null };
      });
      json(res, 200, { contract, students: rows });
    },

    'POST /api/academia/contrato': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      if (!isGymManager({ user: ctx.user, gym: ctx.gym, isAdmin })) return json(res, 403, { error: 'só o gerente muda o contrato', code: 'forbidden' });
      const parsed = parseContractText(await readBody(req) || {});
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      const previous = contractOf(ctx.gym);
      const contract = nextContract(previous, parsed.value, now());
      db().gyms = db().gyms.map(g => (g.id === ctx.gym.id ? { ...g, contract, contractHistory: withHistory(g.contractHistory, contract) } : g));
      if (contract && contract.version !== previous?.version) appendEvent(db(), ctx.gym.id, { type: 'published', at: now(), version: contract.version, actor: { kind: 'staff', id: ctx.user.id, name: ctx.user.name || ctx.user.email || '' } });
      saveDb();
      audit(req, 'academia.contrato', { user: ctx.user, msg: `${ctx.gym.slug}: ${contract ? 'versão ' + contract.version : 'sem contrato'}` });
      json(res, 200, { ok: true, contract });
    },

    // Um contrato assinado em papel que a equipe acabou de enviar ao Blob (o painel confere o arquivo).
    'POST /api/academia/contrato/assinado': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      const parsed = parseSignedUpload(await readBody(req) || {}, { gymId: ctx.gym.id, students: students(ctx.gym.id) });
      if (!parsed.ok) return json(res, parsed.code === 'not-found' ? 404 : 400, { error: parsed.error, code: parsed.code });
      const row = { id: `sc_${now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`, ...parsed.value, at: now(), by: ctx.user.id };
      db().gymSignedContracts = { ...(db().gymSignedContracts || {}), [ctx.gym.id]: [...signed(ctx.gym.id), row] };
      appendEvent(db(), ctx.gym.id, { type: 'signed-upload', at: row.at, studentId: row.studentId, actor: { kind: 'staff', id: ctx.user.id, name: ctx.user.name || ctx.user.email || '' }, detail: row.fileName || '' });
      saveDb();
      audit(req, 'academia.contrato.assinado', { user: ctx.user, msg: `${ctx.gym.slug}: ${row.studentId}` });
      json(res, 200, { ok: true, file: row });
    },

    // Todos os contratos assinados enviados de um aluno, do mais novo ao mais antigo.
    'GET /api/academia/contrato/assinados': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      const studentId = new URL(req.url, 'http://x').searchParams.get('aluno') || '';
      json(res, 200, { files: signedOf(signed(ctx.gym.id), studentId) });
    },

    // O comprovante de um aluno, para imprimir ou guardar: cada aceite, de onde veio e o texto aceito.
    'GET /api/academia/contrato/comprovante': async (req, res) => {
      const ctx = staffGuard(req, res);
      if (!ctx) return;
      const studentId = new URL(req.url, 'http://x').searchParams.get('aluno') || '';
      const student = students(ctx.gym.id).find(s => s.id === studentId);
      if (!student) return json(res, 404, { error: 'aluno não encontrado', code: 'not-found' });
      audit(req, 'academia.contrato.comprovante', { user: ctx.user, msg: `${ctx.gym.slug}: ${student.id}` });
      appendEvent(db(), ctx.gym.id, { type: 'proof-viewed', at: now(), studentId: student.id, actor: { kind: 'staff', id: ctx.user.id, name: ctx.user.name || ctx.user.email || '' }, ip: ipOf(req), userAgent: req.headers?.['user-agent'] });
      saveDb();
      json(res, 200, {
        gym: { name: ctx.gym.name || '', slug: ctx.gym.slug },
        events: eventsFor(db().gymContractEvents?.[ctx.gym.id], student.id),
        // A corrente inteira da academia (todos os alunos): íntegra ou onde quebrou.
        chain: verifyChain(db().gymContractEvents?.[ctx.gym.id]),
        student: { id: student.id, name: student.name || '', email: student.email || '', cpf: student.cpf || '', phone: student.phone || '', birthDate: student.birthDate || '', minor: isMinor(student, now()), guardian: student.guardian || null },
        accepts: proofFor({ gym: ctx.gym, accepts: accepts(ctx.gym.id), studentId }),
        consents: consents(ctx.gym.id).filter(c => c.studentId === studentId).sort((a, b) => a.at - b.at)
      });
    },

    // O app pergunta ao abrir: o contrato a aceitar (se houver) e a decisão sobre os dados de saúde
    // (se o aluno ainda não decidiu). Quem não é aluno (professor, equipe): nada a fazer.
    'GET /api/academia/meu-contrato': async (req, res) => {
      const ctx = studentGuard(req, res);
      if (!ctx) return;
      if (!ctx.student) return json(res, 200, { pending: false });
      const contract = contractOf(ctx.gym);
      const needsContract = !!contract && !hasAccepted(contract, accepts(ctx.gym.id), ctx.student.id);
      const health = lastConsent(consents(ctx.gym.id), ctx.student.id);
      const needsHealth = !health;
      const minor = isMinor(ctx.student, now());
      const base = { healthGranted: health ? health.granted === true : null, minor, guardianName: ctx.student.guardian?.name || '', gymName: ctx.gym.name || '' };
      if (!needsContract && !needsHealth) return json(res, 200, { pending: false, ...base, ...(contract ? { version: contract.version } : {}) });
      // A primeira vez que o app mostra esta versão a este aluno fica no histórico.
      if (needsContract && !hasEvent(db().gymContractEvents?.[ctx.gym.id], { type: 'shown', studentId: ctx.student.id, version: contract.version })) {
        appendEvent(db(), ctx.gym.id, { type: 'shown', at: now(), studentId: ctx.student.id, version: contract.version, actor: { kind: 'student', id: ctx.user.id }, ip: ipOf(req), userAgent: req.headers?.['user-agent'] });
        saveDb();
      }
      json(res, 200, {
        pending: true, ...base, needsContract, needsHealth,
        ...(needsContract ? { version: contract.version, text: renderContract(contract.text, ctx.student), updatedAt: contract.updatedAt } : {})
      });
    },

    // O aluno abre o contrato quando quiser (Configurações → Ver contrato): o texto em vigor com os
    // dados dele, e a versão que ele aceitou e quando.
    'GET /api/academia/meu-contrato/ver': async (req, res) => {
      const ctx = studentGuard(req, res);
      if (!ctx) return;
      if (!ctx.student) return json(res, 403, { error: 'Esta conta não é de um aluno desta academia.', code: 'not-student' });
      const contract = contractOf(ctx.gym);
      const last = lastAccept(accepts(ctx.gym.id), ctx.student.id);
      json(res, 200, {
        gymName: ctx.gym.name || '',
        ...(contract ? { version: contract.version, updatedAt: contract.updatedAt, text: renderContract(contract.text, ctx.student) } : { version: 0, text: '' }),
        acceptedVersion: last?.version || 0, acceptedAt: last?.at || 0
      });
    },

    'POST /api/academia/meu-contrato/aceitar': async (req, res) => {
      const ctx = studentGuard(req, res);
      if (!ctx) return;
      if (!ctx.student) return json(res, 403, { error: 'Esta conta não é de um aluno desta academia.', code: 'not-student' });
      const body = await readBody(req) || {};
      const contract = contractOf(ctx.gym);
      const needsContract = !!contract && !hasAccepted(contract, accepts(ctx.gym.id), ctx.student.id);
      const needsHealth = !lastConsent(consents(ctx.gym.id), ctx.student.id);
      if (!needsContract && !needsHealth) return json(res, 200, { ok: true });
      // O aluno aceita o texto que leu: se a academia mudou o contrato no meio, ele lê o novo antes.
      if (needsContract && body.version !== contract.version) return json(res, 409, { error: 'o contrato mudou, leia a versão nova', code: 'stale' });
      if (needsHealth && typeof body.health !== 'boolean') return json(res, 400, { error: 'diga se autoriza ou não o uso dos dados de saúde', code: 'health' });
      let guardian = null;
      if (isMinor(ctx.student, now())) {
        const g = parseGuardian(body.guardian);
        if (!g.ok) return json(res, 400, { error: g.error, code: g.code });
        guardian = g.value;
      }
      const at = now();
      const origin = { ip: ipOf(req), userAgent: req.headers?.['user-agent'], app: body.app };
      if (needsContract) db().gymContractAccepts = { ...(db().gymContractAccepts || {}), [ctx.gym.id]: recordAccept(accepts(ctx.gym.id), { contract, student: ctx.student, at, origin, guardian }) };
      if (needsHealth) db().gymConsents = { ...(db().gymConsents || {}), [ctx.gym.id]: recordConsent(consents(ctx.gym.id), { student: ctx.student, granted: body.health, at, guardian, origin }) };
      const actor = guardian ? { kind: 'guardian', id: ctx.user.id, name: `${guardian.name} (${guardian.relation})` } : { kind: 'student', id: ctx.user.id, name: ctx.student.name || '' };
      if (needsContract) appendEvent(db(), ctx.gym.id, { type: 'accepted', at, studentId: ctx.student.id, version: contract.version, actor, ...origin });
      if (needsHealth) appendEvent(db(), ctx.gym.id, { type: 'health', at, studentId: ctx.student.id, actor, ...origin, detail: body.health ? 'autorizou' : 'não autorizou' });
      saveDb();
      audit(req, 'academia.contrato.aceite', { user: ctx.user, msg: `${ctx.gym.slug}: ${ctx.student.id}${needsContract ? ' aceitou a versão ' + contract.version : ''}${needsHealth ? (body.health ? ', autorizou' : ', não autorizou') + ' dados de saúde' : ''}${guardian ? ' (pelo responsável)' : ''}` });
      json(res, 200, { ok: true, ...(needsContract ? { version: contract.version } : {}), healthGranted: needsHealth ? body.health : undefined, at });
    },

    // Mudar a decisão sobre os dados de saúde depois (dar ou revogar), pelo app, a qualquer momento.
    'POST /api/academia/meu-consentimento': async (req, res) => {
      const ctx = studentGuard(req, res);
      if (!ctx) return;
      if (!ctx.student) return json(res, 403, { error: 'Esta conta não é de um aluno desta academia.', code: 'not-student' });
      const body = await readBody(req) || {};
      if (typeof body.health !== 'boolean') return json(res, 400, { error: 'diga se autoriza ou não', code: 'health' });
      let guardian = null;
      if (isMinor(ctx.student, now())) {
        const g = parseGuardian(body.guardian);
        if (!g.ok) return json(res, 400, { error: g.error, code: g.code });
        guardian = g.value;
      }
      const at = now();
      const origin = { ip: ipOf(req), userAgent: req.headers?.['user-agent'], app: body.app };
      db().gymConsents = { ...(db().gymConsents || {}), [ctx.gym.id]: recordConsent(consents(ctx.gym.id), { student: ctx.student, granted: body.health, at, guardian, origin }) };
      appendEvent(db(), ctx.gym.id, { type: 'health', at, studentId: ctx.student.id, actor: guardian ? { kind: 'guardian', id: ctx.user.id, name: `${guardian.name} (${guardian.relation})` } : { kind: 'student', id: ctx.user.id, name: ctx.student.name || '' }, ...origin, detail: body.health ? 'autorizou' : 'revogou' });
      saveDb();
      audit(req, 'academia.consentimento.saude', { user: ctx.user, msg: `${ctx.gym.slug}: ${ctx.student.id} ${body.health ? 'autorizou' : 'revogou'}` });
      json(res, 200, { ok: true, healthGranted: body.health, at });
    }
  };
}
