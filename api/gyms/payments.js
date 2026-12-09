/* Mensalidades registradas pela academia. O sistema não cobra nem guarda número de cartão: a
 * academia anota o que recebeu (dinheiro, Pix, maquininha, transferência ou outro). Valores em
 * centavos (inteiros) e período no formato AAAA-MM. Funções puras. */

export const METHODS = ['DINHEIRO', 'PIX', 'CARTAO_MAQUININHA', 'TRANSFERENCIA', 'OUTRO'];
const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_CENTS = 10_000_000; // R$ 100.000,00: acima disso alguém digitou errado

export function parsePayment(input) {
  const studentId = typeof input.studentId === 'string' ? input.studentId : '';
  if (!studentId) return { ok: false, code: 'student', error: 'escolha o aluno' };
  const amount = Number(input.amountCents);
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_CENTS) return { ok: false, code: 'amount', error: 'valor inválido' };
  if (!METHODS.includes(input.method)) return { ok: false, code: 'method', error: 'forma de pagamento inválida' };
  const period = typeof input.period === 'string' ? input.period : '';
  if (!PERIOD.test(period)) return { ok: false, code: 'period', error: 'mês inválido (use AAAA-MM)' };
  const paidOn = typeof input.paidOn === 'string' ? input.paidOn : '';
  if (!DATE.test(paidOn)) return { ok: false, code: 'paidOn', error: 'data do pagamento inválida' };
  return { ok: true, value: { studentId, amountCents: amount, method: input.method, period, paidOn } };
}

// Um aluno paga uma vez por mês. Devolve a nova lista; lança erro com `code` se já pagou o período.
export function addPayment(payments, value, { id, now }) {
  if (payments.some(p => p.studentId === value.studentId && p.period === value.period)) {
    const err = new Error('esse aluno já tem a mensalidade desse mês registrada'); err.code = 'already-paid'; throw err;
  }
  const payment = { id, ...value, createdAt: now };
  return { payments: [...payments, payment], payment };
}

// Situação de cada aluno não cancelado no período: pago ou em aberto.
export function periodStatus(students, payments, period) {
  return students
    .filter(s => s.status !== 'CANCELLED')
    .map(s => {
      const paid = payments.find(p => p.studentId === s.id && p.period === period) || null;
      return { studentId: s.id, name: s.name, paid: !!paid, payment: paid };
    });
}
