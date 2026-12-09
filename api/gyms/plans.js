/* Planos (modalidades e preços) de uma academia. Valores em centavos. Funções puras. */

const MAX_CENTS = 10_000_000; // R$ 100.000,00
const NAME_MIN = 2;
const NAME_MAX = 60;

export function parsePlan(input) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < NAME_MIN || name.length > NAME_MAX) {
    return { ok: false, code: 'name', error: `o nome do plano precisa ter de ${NAME_MIN} a ${NAME_MAX} letras` };
  }
  const price = Number(input.priceCents);
  if (!Number.isInteger(price) || price <= 0 || price > MAX_CENTS) {
    return { ok: false, code: 'price', error: 'valor inválido' };
  }
  return { ok: true, value: { name, priceCents: price } };
}

// Nomes não se repetem dentro da mesma academia (sem diferença entre maiúsculas).
export function addPlan(plans, value, { id, now }) {
  const key = value.name.toLowerCase();
  if (plans.some(p => p.name.toLowerCase() === key)) {
    const err = new Error('já existe um plano com esse nome'); err.code = 'duplicate'; throw err;
  }
  const plan = { id, ...value, active: true, createdAt: now };
  return { plans: [...plans, plan], plan };
}

export function setPlanActive(plans, id, active) {
  if (!plans.some(p => p.id === id)) {
    const err = new Error('plano não encontrado'); err.code = 'not-found'; throw err;
  }
  return plans.map(p => (p.id === id ? { ...p, active: !!active } : p));
}
