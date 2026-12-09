/* Regra da catraca: quem entra. Aluno ativo e com a mensalidade do mês paga. Funções puras.
 * O histórico guarda só as últimas HISTORY_LIMIT entradas por academia. */

export const HISTORY_LIMIT = 500;

export function currentPeriodUtc(nowMs) {
  return new Date(nowMs).toISOString().slice(0, 7);
}

// Devolve { allowed, reason } para um aluno. `payments` são as mensalidades da academia.
export function decideEntry({ student, payments, period }) {
  if (!student) return { allowed: false, reason: 'not-found' };
  if (student.status === 'CANCELLED') return { allowed: false, reason: 'cancelled' };
  if (student.status === 'SUSPENDED') return { allowed: false, reason: 'suspended' };
  if (student.status !== 'ACTIVE') return { allowed: false, reason: 'not-active' };
  const paid = payments.some(p => p.studentId === student.id && p.period === period);
  if (!paid) return { allowed: false, reason: 'unpaid' };
  return { allowed: true, reason: 'ok' };
}

export function recordEntry(history, entry) {
  const next = [...history, entry];
  return next.length > HISTORY_LIMIT ? next.slice(next.length - HISTORY_LIMIT) : next;
}
