/* A manutenção dos aparelhos: o histórico de cada mudança de situação e os problemas que os alunos
 * avisam pelo app. Funções puras; as rotas ficam em equipment-routes.js.
 *   db.gymEquipmentLog[gymId]     { id, at, deviceId, number, name, from, to, note, eta, by, byName }
 *   db.gymEquipmentReports[gymId] { id, at, number, deviceId, deviceName, text, userId, studentId,
 *                                   studentName, status: open|resolved, resolvedAt, resolvedBy, answer } */

export const LOG_MAX = 20000;
export const REPORTS_MAX = 5000;
const TEXT_MAX = 300;
const NUMBER_RE = /^[A-Za-z0-9-]{1,8}$/;

const fail = (code, error) => ({ ok: false, code, error });

export function appendLog(list, entry) {
  return [...(Array.isArray(list) ? list : []), entry].slice(-LOG_MAX);
}

/** O histórico de um aparelho, do mais novo para o mais antigo. */
export function historyOf(list, deviceId) {
  return (Array.isArray(list) ? list : []).filter(e => e.deviceId === deviceId).reverse();
}

export function parseReport(input) {
  const number = typeof input?.number === 'string' ? input.number.trim() : '';
  if (!NUMBER_RE.test(number)) return fail('number', 'diga o número do aparelho');
  const text = typeof input?.text === 'string' ? input.text.trim() : '';
  if (!text || text.length > TEXT_MAX) return fail('text', `conte o problema em até ${TEXT_MAX} letras`);
  return { ok: true, value: { number, text } };
}

export const openReportsFor = list => (Array.isArray(list) ? list : []).filter(r => r.status === 'open');

export function appendReport(list, report) {
  return [...(Array.isArray(list) ? list : []), report].slice(-REPORTS_MAX);
}

export function resolveReport(list, id, { at, by, answer }) {
  const found = (Array.isArray(list) ? list : []).find(r => r.id === id);
  if (!found) return null;
  const clean = typeof answer === 'string' ? answer.trim().slice(0, TEXT_MAX) : '';
  return list.map(r => (r.id === id ? { ...r, status: 'resolved', resolvedAt: at, resolvedBy: by, ...(clean ? { answer: clean } : {}) } : r));
}
