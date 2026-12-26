/* Os documentos da academia com a plataforma: o contrato que a academia assinou com o CorpoFit IA
 * (e aditivos), enviados pelo super-admin. O arquivo fica no Vercel Blob, privado, em
 * contratos/<id da academia>/academia/<arquivo>; a API guarda só o registro em `gym.documents`,
 * do mais novo para o mais antigo:
 *   { id, pathname, fileName, size, contentType, uploadedAt, uploadedBy }
 * Ficam na pasta da academia, então apagar a academia apaga os arquivos (gym-erase.js). */

export const MAX_GYM_DOC_BYTES = 20 * 1024 * 1024;
export const MAX_GYM_DOCS = 50;
export const GYM_DOC_TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const FILE_RE = /^contrato-[a-z0-9]{1,16}\.(pdf|jpg|png|webp)$/;

const err = (code, error) => ({ ok: false, code, error });

export const gymDocFolder = gymId => `contratos/${gymId}/academia/`;

/** O que o painel manda depois de um envio. */
export function parseGymDoc(input, { gymId, now, userId, id }) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return err('doc', 'envie os dados do documento');
  const { pathname, size, contentType } = input;
  const folder = gymDocFolder(gymId);
  const file = typeof pathname === 'string' && pathname.startsWith(folder) ? pathname.slice(folder.length) : '';
  if (!FILE_RE.test(file)) return err('doc-path', 'o arquivo precisa estar na pasta desta academia');
  const ext = GYM_DOC_TYPES[contentType];
  if (!ext || !file.endsWith('.' + ext)) return err('doc-type', 'envie um PDF ou uma foto (JPEG, PNG ou WebP)');
  if (!Number.isInteger(size) || size <= 0 || size > MAX_GYM_DOC_BYTES) return err('doc-size', `o arquivo precisa ter até ${MAX_GYM_DOC_BYTES / 1024 / 1024} MB`);
  const fileName = (typeof input.fileName === 'string' ? input.fileName : '').replace(/[^\p{L}\p{N} ._()-]/gu, '').trim().slice(0, 120) || file;
  return { ok: true, value: { id, pathname, fileName, size, contentType, uploadedAt: now, uploadedBy: userId } };
}

/** Põe o novo no topo. `dropped`: os que saíram pelo limite (o painel apaga os arquivos deles). */
export function addGymDoc(docs, doc) {
  const all = [doc, ...(Array.isArray(docs) ? docs : [])];
  return { docs: all.slice(0, MAX_GYM_DOCS), dropped: all.slice(MAX_GYM_DOCS) };
}

export function removeGymDoc(docs, id) {
  const list = Array.isArray(docs) ? docs : [];
  const removed = list.find(d => d.id === id) || null;
  return { docs: removed ? list.filter(d => d.id !== id) : list, removed };
}
