/* Contratos assinados em papel, enviados pela equipe (foto ou PDF). Funções puras.
 * O arquivo fica no Vercel Blob privado, em contratos/<id da academia>/<id do aluno>-<único>.<ext>,
 * e só a equipe da academia lê, pelo painel. Aqui fica o registro: quem enviou, quando, o arquivo.
 * Nada é apagado ao enviar outro: o histórico mostra cada versão assinada. */

export const MAX_SIGNED_BYTES = 10 * 1024 * 1024;
export const SIGNED_TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const folder = gymId => `contratos/${gymId}/`;
const FILE_RE = /^([A-Za-z0-9_]{1,40})-[a-z0-9]{1,16}\.(pdf|jpg|png|webp)$/;

export function isSignedPathFor(gymId, pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith(folder(gymId))) return false;
  return FILE_RE.test(pathname.slice(folder(gymId).length));
}

const studentOfPath = (gymId, pathname) => FILE_RE.exec(pathname.slice(folder(gymId).length))?.[1] || '';
const cleanName = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f/\\]/g, '').trim().slice(0, 120) : '');

/** O registro de um envio: { ok, value } ou { ok: false, code, error }. */
export function parseSignedUpload(body, { gymId, students }) {
  const studentId = String(body?.studentId || '');
  if (!students.some(s => s.id === studentId)) return { ok: false, code: 'not-found', error: 'aluno não encontrado' };
  const pathname = String(body?.pathname || '');
  if (!isSignedPathFor(gymId, pathname) || studentOfPath(gymId, pathname) !== studentId) return { ok: false, code: 'path', error: 'o arquivo precisa estar na pasta deste aluno' };
  const contentType = String(body?.contentType || '');
  if (!SIGNED_TYPES[contentType] || pathname.split('.').pop() !== SIGNED_TYPES[contentType]) return { ok: false, code: 'type', error: 'envie um PDF ou uma foto (JPEG, PNG ou WebP)' };
  const size = Number(body?.size);
  if (!Number.isInteger(size) || size <= 0 || size > MAX_SIGNED_BYTES) return { ok: false, code: 'size', error: 'o arquivo pode ter até 10 MB' };
  return { ok: true, value: { studentId, pathname, contentType, size, fileName: cleanName(body?.fileName) || pathname.split('/').pop() } };
}

/** Os envios de um aluno, do mais novo ao mais antigo. */
export const signedOf = (list, studentId) => (list || []).filter(x => x.studentId === studentId).sort((a, b) => b.at - a.at);
