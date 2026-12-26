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

/** O aluno tem a mensalidade do mês (`period`) paga: no cartão pelo Mercado Pago ou registrada em Mensalidades. */
export const paidFor = (payments, studentId, period) => (payments || []).some(p => p.studentId === studentId && p.period === period);

/**
 * A situação do aluno depois de um pagamento: matriculado vira ativo quando paga o mês corrente.
 * Suspenso continua suspenso (alguém suspendeu de propósito); um mês atrasado pago não ativa.
 * Devolve a nova situação, ou null quando nada muda.
 */
export function statusAfterPayment(student, paymentPeriod, currentPeriod) {
  if (!student || student.status !== 'ENROLLED' || paymentPeriod !== currentPeriod) return null;
  return 'ACTIVE';
}

/** A equipe só deixa um aluno ativo à mão quando ele já pagou o mês: a ativação vem do pagamento. */
export function canSetActive(payments, studentId, currentPeriod) {
  return paidFor(payments, studentId, currentPeriod);
}

export function recordEntry(history, entry) {
  const next = [...history, entry];
  return next.length > HISTORY_LIMIT ? next.slice(next.length - HISTORY_LIMIT) : next;
}
