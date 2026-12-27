/* Aparelhos da academia: nome, número colado na máquina, tipo (o do catálogo, para o app saber
 * qual máquina indicar em cada exercício) e situação. Funções puras. */
import { KIT_EQUIPMENT, KIT_MACHINES } from './kit.js';

export const STATUSES = ['OK', 'MANUTENCAO', 'FORA'];
const NAME_MIN = 2;
const NAME_MAX = 80;
const NUMBER_RE = /^[A-Za-z0-9-]{1,8}$/;
// Halteres, anilhas e acessórios não têm "máquina 34": só máquinas, polias, bancos e cardio.
const NUMBERABLE_GROUPS = new Set(['polias', 'apoios', 'cardio']);
export const NUMBERABLE = [...KIT_MACHINES, ...KIT_EQUIPMENT.filter(e => NUMBERABLE_GROUPS.has(e.group))];
const KIND_LABEL = new Map(NUMBERABLE.map(k => [k.id, k.label]));
const byNumber = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true });

const fail = (code, error) => ({ ok: false, code, error });

export function parseEquipment(input) {
  const name = typeof input?.name === 'string' ? input.name.replace(/\s+/g, ' ').trim() : '';
  if (name.length < NAME_MIN || name.length > NAME_MAX) return fail('name', `o nome do aparelho precisa ter de ${NAME_MIN} a ${NAME_MAX} letras`);
  const value = { name };
  const number = typeof input.number === 'string' || typeof input.number === 'number' ? String(input.number).trim().toUpperCase() : '';
  if (number) {
    if (!NUMBER_RE.test(number)) return fail('number', 'o número do aparelho aceita até 8 letras, números ou hífen');
    value.number = number;
  }
  const kind = typeof input.kind === 'string' ? input.kind : '';
  if (kind) {
    if (!KIND_LABEL.has(kind)) return fail('kind', 'tipo de aparelho desconhecido');
    value.kind = kind;
  }
  return { ok: true, value };
}

const err = (code, message) => Object.assign(new Error(message), { code });

// Nomes e números não se repetem dentro da mesma academia (nome sem diferença de maiúsculas).
function checkUnique(list, value, exceptId) {
  const others = list.filter(e => e.id !== exceptId);
  if (others.some(e => e.name.toLowerCase() === value.name.toLowerCase())) throw err('duplicate', 'já existe um aparelho com esse nome');
  if (value.number && others.some(e => e.number === value.number)) throw err('number-taken', `o número ${value.number} já está em outro aparelho`);
}

export function addEquipment(list, value, { id, now }) {
  checkUnique(list, value);
  const item = { id, ...value, status: 'OK', createdAt: now };
  return { list: [...list, item], item };
}

export function editEquipment(list, id, value) {
  const current = list.find(e => e.id === id);
  if (!current) throw err('not-found', 'aparelho não encontrado');
  checkUnique(list, value, id);
  const { number, kind, ...rest } = current;
  const next = { ...rest, name: value.name, ...(value.number ? { number: value.number } : {}), ...(value.kind ? { kind: value.kind } : {}) };
  return list.map(e => (e.id === id ? next : e));
}

export function removeEquipment(list, id) {
  if (!list.some(e => e.id === id)) throw err('not-found', 'aparelho não encontrado');
  return list.filter(e => e.id !== id);
}

const NOTE_MAX = 300;
const ETA_RE = /^\d{4}-\d{2}-\d{2}$/;

/** O que a manutenção manda ao mudar a situação: o motivo (interno) e a previsão de volta. Ao voltar
 *  para Funcionando não há previsão. */
export function parseStatusChange(input) {
  const status = input?.status;
  if (!STATUSES.includes(status)) return fail('status', 'situação inválida');
  const note = typeof input?.note === 'string' ? input.note.trim() : '';
  if (note.length > NOTE_MAX) return fail('note', `o motivo pode ter até ${NOTE_MAX} letras`);
  const eta = status === 'OK' ? '' : (typeof input?.eta === 'string' ? input.eta.trim() : '');
  if (eta && (!ETA_RE.test(eta) || !Number.isFinite(Date.parse(eta)))) return fail('eta', 'a previsão precisa ser uma data');
  return { ok: true, value: { status, note, eta } };
}

/** Muda a situação. Fora de Funcionando o aparelho guarda o motivo e a previsão; ao voltar, perde os dois. */
export function setEquipmentStatus(list, id, status, { note = '', eta = '', at, by } = {}) {
  if (!STATUSES.includes(status)) throw err('status', 'situação inválida');
  if (!list.some(e => e.id === id)) throw err('not-found', 'aparelho não encontrado');
  return list.map(e => {
    if (e.id !== id) return e;
    const { statusNote: _n, statusEta: _e, statusAt: _a, statusBy: _b, ...rest } = e;
    return {
      ...rest, status,
      ...(status !== 'OK' && note ? { statusNote: note } : {}),
      ...(status !== 'OK' && eta ? { statusEta: eta } : {}),
      ...(at !== undefined ? { statusAt: at } : {}),
      ...(by ? { statusBy: by } : {})
    };
  });
}

const HEX = /^#([0-9a-f]{6})$/i;

/** As cores que a academia escolheu para as etiquetas das máquinas: fundo, número e nome do
 *  exercício. null volta para as cores da marca. */
export function parseLabelColors(input) {
  if (input === null) return { ok: true, value: null };
  const out = {};
  for (const k of ['bg', 'number', 'text']) {
    const v = typeof input?.[k] === 'string' ? input[k].trim() : '';
    if (!HEX.test(v)) return fail('color', 'escolha as três cores (fundo, número e nome)');
    out[k] = v.toLowerCase();
  }
  return { ok: true, value: out };
}

/** O que o app recebe (sem login): os aparelhos numerados parados, sem o motivo interno. */
export function publicMaintenance(list) {
  return (Array.isArray(list) ? list : [])
    .filter(e => e.status !== 'OK' && e.number && e.kind)
    .sort((a, b) => byNumber(a.number, b.number))
    .map(e => ({ number: e.number, name: e.name, kind: e.kind, status: e.status, eta: e.statusEta || '', since: e.statusAt || 0 }));
}

/** O próximo número livre (maior número inteiro + 1). */
export function nextNumber(list) {
  const used = list.map(e => Number(e.number)).filter(Number.isInteger);
  return String((used.length ? Math.max(...used) : 0) + 1);
}

/** Um aparelho numerado para cada máquina marcada que ainda não tem nenhum. Números que o gerente
 * digitou no modelo antigo (kit.numbers / kit.names) viram aparelhos com esses números. */
export function seedFromKit(list, kit, { idFor, now }) {
  const marked = new Set([...(kit?.machines || []), ...(kit?.equipment || [])]);
  const out = [...list];
  let n = 0;
  const add = (kind, number, name) => {
    let finalName = name;
    if (out.some(e => e.name.toLowerCase() === finalName.toLowerCase())) finalName = `${name} ${number}`;
    if (out.some(e => e.number === number || e.name.toLowerCase() === finalName.toLowerCase())) return;
    out.push({ id: idFor(n++), name: finalName, number, kind, status: 'OK', createdAt: now });
  };
  for (const k of NUMBERABLE) {
    if (!marked.has(k.id) || out.some(e => e.kind === k.id)) continue;
    const typed = Array.isArray(kit?.numbers?.[k.id]) ? kit.numbers[k.id].filter(v => typeof v === 'string' && NUMBER_RE.test(v)) : [];
    if (typed.length) for (const num of [...typed].sort(byNumber)) add(k.id, num, kit?.names?.[num] || k.label);
    else add(k.id, nextNumber(out), k.label);
  }
  return out;
}

/** O que o app recebe: os números dos aparelhos funcionando, por tipo, e os nomes que dizem mais
 * que o tipo ("Leg press 45°" sim, "Leg press" não). */
export function numbersFromDevices(list) {
  const numbers = {};
  const names = {};
  for (const e of [...list].sort((a, b) => byNumber(a.number || '', b.number || ''))) {
    if (!e.number || !e.kind || e.status !== 'OK') continue;
    (numbers[e.kind] ||= []).push(e.number);
    if (e.name !== KIND_LABEL.get(e.kind)) names[e.number] = e.name;
  }
  return { numbers, names };
}
