/* O contrato da academia com o aluno. A academia escreve o texto (o sistema não redige contrato);
 * o aluno lê e aceita no app, no primeiro acesso e de novo a cada versão nova. Funções puras.
 *
 *   gym.contract = { version, text, sha256, updatedAt }     o texto em vigor (version sobe a cada mudança)
 *   gym.contractHistory = [{ version, text, sha256, updatedAt }]   toda versão que já vigorou
 *   db.gymContractAccepts[gymId] = [{ studentId, email, name, cpf, phone, version, sha256, at, ip, userAgent, app }]
 *   (nome, e-mail, CPF e telefone como estavam no cadastro na hora do aceite)
 *
 * O aceite guarda a versão e o SHA-256 do texto aceito; o texto de cada versão fica uma vez só no
 * histórico. Assim dá para provar depois o que foi aceito, mesmo que a academia mude o contrato.
 * Nada se apaga: um aceite novo entra ao lado dos antigos.
 *
 * O IP, o aparelho (user agent) e a versão do app ficam só para provar de onde veio o aceite
 * (LGPD: exercício regular de direitos). Nunca saem para o app, só para o comprovante do painel. */
import crypto from 'node:crypto';
import { formatCpf, ADDRESS_KEYS } from './students.js';

export const sha256 = text => crypto.createHash('sha256').update(text, 'utf8').digest('hex');
export const HISTORY_MAX = 100;

export const CONTRACT_MIN = 50;
export const CONTRACT_MAX = 40000;
export const ACCEPTS_MAX = 20000;

/* A qualificação do CONTRATANTE: um bloco fixo que o contrato sempre tem. A academia escreve em
 * volta dele, mas não o tira; o texto guarda a marca e cada aluno vê os próprios dados no lugar. */
export const PARTY_MARK = '{{CONTRATANTE}}';
const count = (text, mark) => text.split(mark).length - 1;

const blank = n => '_'.repeat(n);
const fmtCep = v => (/^\d{8}$/.test(v || '') ? `${v.slice(0, 5)}-${v.slice(5)}` : '');
/** "CONTRATANTE: João, CPF 000.000.000-00, residente na Rua X, nº 1, Cidade/UF, CEP …, telefone …, e-mail …." */
export function partyLine(s) {
  const street = s?.street ? `${s.street}, nº ${s.number || blank(5)}${s.complement ? `, ${s.complement}` : ''}` : `${blank(22)}, nº ${s?.number || blank(5)}`;
  const place = s?.city || s?.state ? `${s.city || blank(12)}/${s.state || blank(2)}` : `${blank(12)}/${blank(2)}`;
  const guardian = s?.guardian?.name ? `, neste ato representado(a) por seu responsável legal ${s.guardian.name}` : '';
  return `CONTRATANTE: ${s?.name || blank(30)}, CPF ${s?.cpf ? formatCpf(s.cpf) : '___.___.___-__'}, residente na ${street}, ${place}, CEP ${fmtCep(s?.cep) || '_____-___'}, telefone ${s?.phone || blank(14)}, e-mail ${s?.email || blank(20)}${guardian}.`;
}

/** O contrato como o aluno vê: a marca trocada pelos dados dele (sem marca, o bloco vai no topo). */
export function renderContract(text, student) {
  const t = typeof text === 'string' ? text : '';
  return t.includes(PARTY_MARK) ? t.replace(PARTY_MARK, partyLine(student)) : `${partyLine(student)}\n\n${t}`;
}

export function parseContractText(input) {
  let text = typeof input?.text === 'string' ? input.text.replace(/\r\n/g, '\n').trim() : '';
  if (!text) return { ok: true, value: '' };
  const marks = count(text, PARTY_MARK);
  if (marks > 1) return { ok: false, code: 'party-twice', error: 'o bloco do CONTRATANTE só pode aparecer uma vez' };
  if (marks === 0) text = `${PARTY_MARK}\n\n${text}`;
  if (text.length < CONTRACT_MIN) return { ok: false, code: 'short', error: `o contrato precisa ter pelo menos ${CONTRACT_MIN} letras` };
  if (text.length > CONTRACT_MAX) return { ok: false, code: 'long', error: `o contrato pode ter no máximo ${CONTRACT_MAX} letras` };
  return { ok: true, value: text };
}

/** O contrato novo da academia. Texto vazio tira o contrato; o mesmo texto não muda a versão. */
export function nextContract(current, text, now) {
  if (!text) return null;
  if (current?.text === text) return current;
  return { version: (current?.version || 0) + 1, text, sha256: sha256(text), updatedAt: now };
}

/** O histórico com a versão nova no fim (a mesma versão não entra duas vezes). */
export function withHistory(history, contract) {
  const list = Array.isArray(history) ? history : [];
  if (!contract || list.some(h => h.version === contract.version)) return list;
  return [...list, contract].slice(-HISTORY_MAX);
}

/** O contrato em vigor, ou null. */
export function contractOf(gym) {
  const c = gym?.contract;
  return c && typeof c.text === 'string' && c.text && Number.isInteger(c.version) && c.version > 0 ? c : null;
}

/** O último aceite de um aluno, ou null. */
export function lastAccept(accepts, studentId) {
  let found = null;
  for (const a of accepts || []) if (a.studentId === studentId && (!found || a.at >= found.at)) found = a;
  return found;
}

/** Se o aluno já aceitou a versão em vigor. Sem contrato, não há nada a aceitar. */
export function hasAccepted(contract, accepts, studentId) {
  if (!contract) return true;
  return lastAccept(accepts, studentId)?.version === contract.version;
}

/** O aceite do aluno, guardado ao lado dos anteriores (e com a cópia do texto aceito). */
const cleanText = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
const IP = /^[0-9a-fA-F:.]{3,45}$/;

/** Where an acceptance came from, cleaned: never a header stored verbatim. */
export function cleanOrigin({ ip, userAgent, app } = {}) {
  const addr = cleanText(ip, 45).replace(/^\[|\]$/g, '').replace(/^::ffff:/, '');
  return { ip: IP.test(addr) ? addr : '', userAgent: cleanText(userAgent, 300), app: cleanText(app, 60) };
}

export function recordAccept(accepts, { contract, student, at, origin, guardian }) {
  const list = Array.isArray(accepts) ? accepts : [];
  if (lastAccept(list, student.id)?.version === contract.version) return list;
  const snapshot = Object.fromEntries(['cpf', 'phone', ...ADDRESS_KEYS].filter(k => student[k]).map(k => [k, student[k]]));
  if (student.guardian?.name) snapshot.guardian = { name: student.guardian.name };
  return [...list, { studentId: student.id, email: student.email || '', name: student.name || '', ...snapshot, shownSha256: sha256(renderContract(contract.text, student)), version: contract.version, sha256: contract.sha256 || sha256(contract.text), at, by: guardian ? 'guardian' : 'student', ...(guardian ? { guardianName: guardian.name, guardianRelation: guardian.relation } : {}), ...cleanOrigin(origin) }].slice(-ACCEPTS_MAX);
}

/** O comprovante de um aluno: cada aceite com o texto exato da versão aceita (do histórico). */
export function proofFor({ gym, accepts, studentId }) {
  const history = Array.isArray(gym?.contractHistory) ? gym.contractHistory : [];
  const current = contractOf(gym);
  const textOf = version => history.find(h => h.version === version) || (current?.version === version ? current : null);
  return (accepts || []).filter(a => a.studentId === studentId).sort((a, b) => a.at - b.at).map(a => {
    const v = textOf(a.version);
    // O texto como o aluno viu: o modelo da versão com os dados que ele tinha na hora do aceite.
    return { ...a, template: v?.text || '', text: v ? renderContract(v.text, a) : '', textMatches: !!v && (v.sha256 || sha256(v.text)) === a.sha256 };
  });
}

/* ---------- menor de idade e dados de saúde ----------
 * Aluno menor: quem aceita o contrato e decide sobre os dados de saúde é o responsável (LGPD art. 14;
 * Código Civil, arts. 3º a 5º). Ele confirma o nome e o vínculo no app, no aparelho do aluno.
 * Dados de saúde (peso, medidas, fotos, frequência cardíaca, lesões contadas ao Coach) são sensíveis
 * (LGPD art. 11, I): consentimento à parte, específico e destacado, que o aluno pode negar ou
 * revogar a qualquer momento sem perder o resto do app.
 *   db.gymConsents[gymId] = [{ studentId, kind: 'health', granted, at, by, guardianName, guardianRelation, ip, userAgent, app }] */

export const RELATIONS = { mae: 'mãe', pai: 'pai', responsavel: 'responsável legal' };

/** O responsável que confirmou no app, ou o erro. */
export function parseGuardian(input) {
  const name = cleanText(input?.name, 80);
  const relation = typeof input?.relation === 'string' && RELATIONS[input.relation] ? input.relation : '';
  if (name.length < 2) return { ok: false, code: 'guardian', error: 'o responsável precisa escrever o próprio nome' };
  if (!relation) return { ok: false, code: 'guardian', error: 'diga se é a mãe, o pai ou o responsável legal' };
  if (input?.confirm !== true) return { ok: false, code: 'guardian', error: 'o responsável precisa confirmar que é o responsável legal' };
  return { ok: true, value: { name, relation } };
}

/** A última decisão do aluno sobre um tipo de consentimento, ou null se nunca decidiu. */
export function lastConsent(consents, studentId, kind = 'health') {
  let found = null;
  for (const c of consents || []) if (c.studentId === studentId && c.kind === kind && (!found || c.at >= found.at)) found = c;
  return found;
}

/** Uma decisão nova, ao lado das antigas (o histórico mostra quando deu e quando revogou). */
export function recordConsent(consents, { student, kind = 'health', granted, at, guardian, origin }) {
  const list = Array.isArray(consents) ? consents : [];
  return [...list, {
    studentId: student.id, kind, granted: granted === true, at,
    by: guardian ? 'guardian' : 'student',
    ...(guardian ? { guardianName: guardian.name, guardianRelation: guardian.relation } : {}),
    ...cleanOrigin(origin)
  }].slice(-ACCEPTS_MAX);
}

/** Whether the Coach may receive this account's health data: no, while it is an active student of a
 *  gym and the last decision there is missing or a refusal. Accounts outside any gym: yes. */
export function healthAllowed(db, user) {
  const email = typeof user?.email === 'string' ? user.email.toLowerCase() : '';
  if (!email) return true;
  for (const gym of db?.gyms || []) {
    const student = (db.gymStudents?.[gym.id] || []).find(s => s.email === email && s.status !== 'CANCELLED');
    if (!student) continue;
    const last = lastConsent(db.gymConsents?.[gym.id], student.id);
    if (!last || last.granted !== true) return false;
  }
  return true;
}
