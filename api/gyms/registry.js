/* Cadastro de academias (tenants) do painel super-admin: validação e operações puras sobre a lista
 * `db.gyms`. Cada academia tem marca própria (nome, logo, cores) e um slug estável que identifica o
 * app dela. Nada aqui toca em disco: quem chama guarda a lista no db.json. */

import { APP_NAME_MAX } from './brand.js';

export const STATUSES = ['draft', 'active', 'paused'];
export const DEFAULT_BRAND = { primary: '#7c5cff', accent: '#22c55e' };
const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const RESERVED = new Set(['admin', 'api', 'app', 'www', 'static', 'login', 'superadmin']);

export function slugify(text) {
  return String(text || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '');
const color = (v, fallback) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : fallback);

// Valida a entrada de criação ou edição. Devolve { ok, value } ou { ok: false, error, code }.
export function parseGym(input, { current = null } = {}) {
  const name = clean(input.name, 60);
  if (!name) return { ok: false, code: 'name', error: 'a academia precisa de um nome' };
  const slug = current ? current.slug : clean(input.slug, 40) || slugify(name);
  if (!SLUG.test(slug) || RESERVED.has(slug)) return { ok: false, code: 'slug', error: 'o endereço (slug) só pode ter letras minúsculas, números e hífen, de 3 a 40 caracteres' };
  const status = STATUSES.includes(input.status) ? input.status : (current?.status || 'draft');
  return {
    ok: true,
    value: {
      name,
      slug,
      // Nome curto sob o ícone do app (gyms/brand.js); vazio = usa o nome da academia.
      appName: clean(input.appName, APP_NAME_MAX),
      city: clean(input.city, 60),
      contact: clean(input.contact, 120),
      logoUrl: /^https:\/\//.test(clean(input.logoUrl, 300)) ? clean(input.logoUrl, 300) : '',
      brand: {
        primary: color(input.brand?.primary, current?.brand?.primary || DEFAULT_BRAND.primary),
        accent: color(input.brand?.accent, current?.brand?.accent || DEFAULT_BRAND.accent)
      },
      status,
      // A academia paga pela IA (gyms/ai.js): seus alunos e a equipe usam o Coach com a chave da plataforma.
      aiEnabled: input.aiEnabled === undefined ? !!current?.aiEnabled : input.aiEnabled === true,
      demo: current ? !!current.demo : !!input.demo
    }
  };
}

export function findGym(gyms, id) {
  return gyms.find(g => g.id === id) || null;
}

// Devolve a nova lista. Lança erro com `code` quando o slug já existe.
export function addGym(gyms, value, { id, now }) {
  if (gyms.some(g => g.slug === value.slug)) {
    const err = new Error('já existe uma academia com esse endereço'); err.code = 'slug-taken'; throw err;
  }
  const gym = { id, ...value, createdAt: now, updatedAt: now };
  return { gyms: [...gyms, gym], gym };
}

export function patchGym(gyms, id, value, { now }) {
  const current = findGym(gyms, id);
  if (!current) { const err = new Error('academia não encontrada'); err.code = 'not-found'; throw err; }
  const gym = { ...current, ...value, slug: current.slug, updatedAt: now };
  return { gyms: gyms.map(g => (g.id === id ? gym : g)), gym };
}

// A academia de demonstração já cadastrada, com dados fictícios. Criada só se ainda não existir.
export const DEMO_GYM = {
  name: 'Academia Demo Fit',
  slug: 'demo-fit',
  city: 'São Paulo, SP',
  contact: 'contato@demo-fit.example',
  logoUrl: '',
  brand: { primary: '#0ea5e9', accent: '#f59e0b' },
  status: 'active',
  demo: true
};

export function seedDemoGym(gyms, { id, now }) {
  if (gyms.some(g => g.slug === DEMO_GYM.slug)) return { gyms, gym: null };
  return addGym(gyms, DEMO_GYM, { id, now });
}
