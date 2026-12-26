/* Histórico do contrato (auditoria): tudo o que aconteceu com o contrato de cada aluno, na ordem,
 * com quando, quem e de onde. Nada se apaga; o comprovante do painel mostra a linha do tempo.
 *
 *   db.gymContractEvents[gymId] = [{ type, at, studentId?, version?, actor?, ip?, userAgent?, app?, detail? }]
 *
 *   published     a academia salvou uma versão nova do contrato (vale para todos)
 *   shown         o app mostrou o contrato ao aluno pela primeira vez nessa versão
 *   accepted      o aluno (ou o responsável) tocou em "Li e concordo"
 *   health        o aluno autorizou ou negou os dados de saúde
 *   signed-upload a equipe enviou o contrato assinado em papel
 *   student-data  a equipe cadastrou ou mudou nome, e-mail, CPF, telefone ou nascimento do aluno
 *   proof-viewed  alguém da equipe abriu o comprovante
 * Funções puras. */
import { cleanOrigin } from './contract.js';

export const EVENT_TYPES = ['published', 'shown', 'accepted', 'health', 'signed-upload', 'student-data', 'proof-viewed'];
export const EVENTS_MAX = 50000;
const short = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');

export function recordEvent(list, event) {
  const current = Array.isArray(list) ? list : [];
  if (!EVENT_TYPES.includes(event?.type) || !Number.isFinite(event.at)) return current;
  const origin = event.ip || event.userAgent || event.app ? cleanOrigin(event) : null;
  const row = {
    type: event.type, at: event.at,
    ...(event.studentId ? { studentId: String(event.studentId) } : {}),
    ...(Number.isInteger(event.version) ? { version: event.version } : {}),
    ...(event.actor ? { actor: { kind: short(event.actor.kind, 20), ...(event.actor.id ? { id: short(event.actor.id, 80) } : {}), ...(event.actor.name ? { name: short(event.actor.name, 80) } : {}) } } : {}),
    ...(origin ? Object.fromEntries(Object.entries(origin).filter(([, v]) => v)) : {}),
    ...(event.detail ? { detail: short(event.detail, 300) } : {})
  };
  return [...current, row].slice(-EVENTS_MAX);
}

/** Se já existe um evento desse tipo para o aluno nessa versão. */
export const hasEvent = (list, { type, studentId, version }) =>
  (list || []).some(e => e.type === type && e.studentId === studentId && (version === undefined || e.version === version));

/** A linha do tempo de um aluno: os eventos dele e as versões publicadas, em ordem. */
export const eventsFor = (list, studentId) =>
  (list || []).filter(e => e.studentId === studentId || (!e.studentId && e.type === 'published')).sort((a, b) => a.at - b.at);

const FIELD_LABELS = { name: 'nome', email: 'e-mail', cpf: 'CPF', phone: 'telefone', birthDate: 'nascimento' };
/** Os dados de identificação que mudaram entre dois cadastros ("CPF, e-mail"), sem os valores. */
export function changedFields(before, after) {
  return Object.entries(FIELD_LABELS).filter(([k]) => (before?.[k] || '') !== (after?.[k] || '')).map(([, label]) => label).join(', ');
}

/** Grava um evento direto no banco (as rotas usam isto). */
export function appendEvent(db, gymId, event) {
  db.gymContractEvents = { ...(db.gymContractEvents || {}), [gymId]: recordEvent(db.gymContractEvents?.[gymId], event) };
}
