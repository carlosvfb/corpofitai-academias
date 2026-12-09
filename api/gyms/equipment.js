/* Equipamentos da academia (aparelhos e seu estado). Funções puras. */

export const STATUSES = ['OK', 'MANUTENCAO', 'FORA'];
const NAME_MIN = 2;
const NAME_MAX = 80;

export function parseEquipment(input) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < NAME_MIN || name.length > NAME_MAX) {
    return { ok: false, code: 'name', error: `o nome do aparelho precisa ter de ${NAME_MIN} a ${NAME_MAX} letras` };
  }
  return { ok: true, value: { name } };
}

// Nomes não se repetem dentro da mesma academia (sem diferença entre maiúsculas).
export function addEquipment(list, value, { id, now }) {
  const key = value.name.toLowerCase();
  if (list.some(e => e.name.toLowerCase() === key)) {
    const err = new Error('já existe um aparelho com esse nome'); err.code = 'duplicate'; throw err;
  }
  const item = { id, name: value.name, status: 'OK', createdAt: now };
  return { list: [...list, item], item };
}

export function setEquipmentStatus(list, id, status) {
  if (!STATUSES.includes(status)) {
    const err = new Error('situação inválida'); err.code = 'status'; throw err;
  }
  if (!list.some(e => e.id === id)) {
    const err = new Error('aparelho não encontrado'); err.code = 'not-found'; throw err;
  }
  return list.map(e => (e.id === id ? { ...e, status } : e));
}
