import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify, parseGym, addGym, patchGym, seedDemoGym, DEMO_GYM } from '../gyms/registry.js';

const NOW = 1000;

test('slugify turns a name into a lowercase, accent-free address', () => {
  assert.equal(slugify('Academia Fênix & Cia'), 'academia-fenix-cia');
  assert.equal(slugify('  --  '), '');
});

test('parseGym requires a name and derives the slug from it', () => {
  const r = parseGym({ name: 'Smart Gym Centro' });
  assert.equal(r.ok, true);
  assert.equal(r.value.slug, 'smart-gym-centro');
  assert.equal(r.value.status, 'draft');
  assert.deepEqual(r.value.brand, { primary: '#7c5cff', accent: '#22c55e' });
});

test('parseGym refuses an empty name and reserved or malformed slugs', () => {
  assert.equal(parseGym({ name: '   ' }).code, 'name');
  assert.equal(parseGym({ name: 'Admin' }).code, 'slug');
  assert.equal(parseGym({ name: 'X', slug: 'ab' }).code, 'slug');
  assert.equal(parseGym({ name: 'X', slug: 'Com Espaço' }).code, 'slug');
});

test('parseGym keeps only https logos and valid hex colours', () => {
  const r = parseGym({ name: 'Academia Alfa', logoUrl: 'http://x.example/a.png', brand: { primary: 'vermelho', accent: '#ABCDEF' } });
  assert.equal(r.value.logoUrl, '');
  assert.equal(r.value.brand.primary, '#7c5cff');
  assert.equal(r.value.brand.accent, '#abcdef');
});

test('addGym rejects a slug already taken', () => {
  const first = addGym([], parseGym({ name: 'Alfa' }).value, { id: 'g1', now: NOW });
  assert.throws(() => addGym(first.gyms, parseGym({ name: 'Alfa' }).value, { id: 'g2', now: NOW }), err => err.code === 'slug-taken');
});

test('patchGym never changes the slug of an existing gym', () => {
  const { gyms } = addGym([], parseGym({ name: 'Alfa' }).value, { id: 'g1', now: NOW });
  const next = patchGym(gyms, 'g1', { ...parseGym({ name: 'Alfa Nova' }).value, slug: 'outro' }, { now: 2 });
  assert.equal(next.gym.slug, 'alfa');
  assert.equal(next.gym.name, 'Alfa Nova');
  assert.equal(next.gym.updatedAt, 2);
});

test('patchGym reports a missing gym', () => {
  assert.throws(() => patchGym([], 'nope', parseGym({ name: 'X' }).value, { now: 1 }), err => err.code === 'not-found');
});

test('seedDemoGym adds the fictional demo gym once', () => {
  const once = seedDemoGym([], { id: 'demo', now: NOW });
  assert.equal(once.gym.slug, DEMO_GYM.slug);
  assert.equal(once.gym.demo, true);
  const twice = seedDemoGym(once.gyms, { id: 'other', now: NOW });
  assert.equal(twice.gym, null);
  assert.equal(twice.gyms.length, 1);
});
