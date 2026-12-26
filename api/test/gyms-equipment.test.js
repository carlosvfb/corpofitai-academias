import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEquipment, addEquipment, setEquipmentStatus } from '../gyms/equipment.js';
import { equipmentRoutes } from '../gyms/equipment-routes.js';

const GYM = { id: 'g1', slug: 'alfa', staff: [{ userId: 'gerente', role: 'manager' }, { userId: 'rec', role: 'reception' }] };
const isAdmin = u => u.id === 'owner';

test('a device needs a name of 2 to 80 letters', () => {
  assert.equal(parseEquipment({ name: 'A' }).code, 'name');
  assert.equal(parseEquipment({ name: 'x'.repeat(81) }).code, 'name');
  assert.deepEqual(parseEquipment({ name: '  Esteira 3  ' }).value, { name: 'Esteira 3' });
});

test('a new device starts OK, and names do not repeat in the same gym', () => {
  const first = addEquipment([], { name: 'Esteira 3' }, { id: 'e1', now: 1 });
  assert.equal(first.item.status, 'OK');
  assert.throws(() => addEquipment(first.list, { name: 'ESTEIRA 3' }, { id: 'e2', now: 2 }), err => err.code === 'duplicate');
});

test('status moves between OK, maintenance and out of service only', () => {
  const list = addEquipment([], { name: 'Esteira 3' }, { id: 'e1', now: 1 }).list;
  assert.equal(setEquipmentStatus(list, 'e1', 'MANUTENCAO')[0].status, 'MANUTENCAO');
  assert.throws(() => setEquipmentStatus(list, 'e1', 'QUEBRADO'), err => err.code === 'status');
  assert.throws(() => setEquipmentStatus(list, 'nope', 'FORA'), err => err.code === 'not-found');
});

function harness(sessionUser, equipment = {}) {
  const state = { db: { gyms: [GYM], gymEquipment: equipment }, saves: 0 };
  const routes = equipmentRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body || {},
    readSession: () => sessionUser,
    isAdmin,
    audit: () => {},
    db: () => state.db,
    saveDb: () => { state.saves++; },
    now: () => 9
  });
  return { state, routes };
}

test('the manager registers a device, and the list shows it', async () => {
  const h = harness({ id: 'gerente' });
  const res = {};
  await h.routes['POST /api/academia/equipamentos']({ url: '/api/academia/equipamentos?gym=alfa', body: { name: 'Esteira 3' } }, res);
  assert.equal(res.code, 200);
  const list = {};
  await h.routes['GET /api/academia/equipamentos']({ url: '/api/academia/equipamentos?gym=alfa' }, list);
  assert.equal(list.body.equipment[0].name, 'Esteira 3');
});

test('reception cannot register a device, but can mark one out of service', async () => {
  const reg = {};
  await harness({ id: 'rec' }).routes['POST /api/academia/equipamentos']({ url: '/api/academia/equipamentos?gym=alfa', body: { name: 'Esteira 3' } }, reg);
  assert.equal(reg.code, 403);

  const seeded = { g1: [{ id: 'e1', name: 'Esteira 3', status: 'OK' }] };
  const h = harness({ id: 'rec' }, seeded);
  const sit = {};
  await h.routes['POST /api/academia/equipamentos/situacao']({ url: '/api/academia/equipamentos/situacao?gym=alfa', body: { id: 'e1', status: 'FORA' } }, sit);
  assert.equal(sit.code, 200);
  assert.equal(h.state.db.gymEquipment.g1[0].status, 'FORA');
});

test('a student (no staff role) gets 403 and nothing is written', async () => {
  const h = harness({ id: 'aluno' });
  const res = {};
  await h.routes['POST /api/academia/equipamentos']({ url: '/api/academia/equipamentos?gym=alfa', body: { name: 'Esteira 3' } }, res);
  assert.equal(res.code, 403);
  assert.equal(h.state.saves, 0);
});

/* ---------- o que a academia tem (kit.js) ---------- */
import { cleanKit, kitOf } from '../gyms/kit.js';
import { publicBrand } from '../gyms/brand.js';

test('the kit keeps only known equipment and machines, once each', () => {
  assert.deepEqual(cleanKit({ equipment: ['dumbbell', 'laser', 'dumbbell', 7], machines: ['leg-press', 'teleporter'] }),
    { equipment: ['dumbbell'], machines: ['leg-press'] });
  assert.deepEqual(cleanKit(null), { equipment: [], machines: [] });
});

test('a gym with nothing ticked has no kit, so the app does not filter', () => {
  assert.equal(kitOf({}), null);
  assert.equal(kitOf({ kit: { equipment: [], machines: [] } }), null);
  assert.deepEqual(kitOf({ kit: { equipment: ['cable'], machines: [] } }), { equipment: ['cable'], machines: [] });
});

test('the manager saves the kit, every staff member reads it, and the public brand carries it', async () => {
  const h = harness({ id: 'gerente' });
  const save = {};
  await h.routes['POST /api/academia/kit']({ url: '/api/academia/kit?gym=alfa', body: { equipment: ['dumbbell', 'bench'], machines: ['leg-press'] } }, save);
  assert.equal(save.code, 200);
  assert.equal(h.state.saves, 1);
  const read = {};
  await h.routes['GET /api/academia/kit']({ url: '/api/academia/kit?gym=alfa' }, read);
  assert.deepEqual([read.body.kit.equipment, read.body.kit.machines], [['dumbbell', 'bench'], ['leg-press']]);
  assert.ok(read.body.options.machines.length > 20);
  // Leg press e banco ganham um aparelho numerado; halteres não.
  assert.deepEqual(publicBrand(h.state.db.gyms[0]).kit, { equipment: ['dumbbell', 'bench'], machines: ['leg-press'], numbers: { 'leg-press': ['1'], bench: ['2'] } });
});

test('reception can read the kit but not change it', async () => {
  const h = harness({ id: 'rec' });
  const save = {};
  await h.routes['POST /api/academia/kit']({ url: '/api/academia/kit?gym=alfa', body: { equipment: ['dumbbell'] } }, save);
  assert.equal(save.code, 403);
  assert.equal(h.state.saves, 0);
  const read = {};
  await h.routes['GET /api/academia/kit']({ url: '/api/academia/kit?gym=alfa' }, read);
  assert.equal(read.code, 200);
});

test('machine numbers keep only marked items, short codes, once each, in number order', async () => {
  const { cleanNumbers } = await import('../gyms/kit.js');
  const kit = { equipment: ['cable'], machines: ['leg-press'] };
  assert.deepEqual(cleanNumbers({ 'leg-press': ['35', ' 34 ', '34', 'x'.repeat(20), '<b>'], cable: ['12'], 'leg-curl': ['9'], teleporter: ['1'] }, kit),
    { 'leg-press': ['34', '35'], cable: ['12'] });
  assert.deepEqual(cleanNumbers('junk', kit), {});
  assert.deepEqual(kitOf({ kit: { ...kit, numbers: { 'leg-press': ['34'] } } }), { ...kit, numbers: { 'leg-press': ['34'] } });
});

test('each machine number can carry its own name, kept only for numbers in use', async () => {
  const { cleanNumberNames } = await import('../gyms/kit.js');
  const numbers = { 'leg-press': ['3', '4'] };
  assert.deepEqual(cleanNumberNames({ 3: ' Leg press 45° ', 4: 'Leg press horizontal', 9: 'Sobra', 5: 7 }, numbers),
    { 3: 'Leg press 45°', 4: 'Leg press horizontal' });
  assert.equal(cleanNumberNames({ 3: 'x'.repeat(80) }, numbers)[3].length, 40);
  assert.deepEqual(cleanNumberNames('junk', numbers), {});
});

/* ---------- aparelhos numerados (a lista que liga máquina, número e app) ---------- */
import { seedFromKit, editEquipment, removeEquipment, numbersFromDevices } from '../gyms/equipment.js';

test('a device can carry a number and a type, and numbers do not repeat', () => {
  assert.deepEqual(parseEquipment({ name: 'Leg press 45°', number: ' 3 ', kind: 'leg-press' }).value, { name: 'Leg press 45°', number: '3', kind: 'leg-press' });
  assert.equal(parseEquipment({ name: 'Leg', number: '<3>' }).code, 'number');
  assert.equal(parseEquipment({ name: 'Leg', kind: 'teleporter' }).code, 'kind');
  const one = addEquipment([], { name: 'Leg press 45°', number: '3', kind: 'leg-press' }, { id: 'e1', now: 1 }).list;
  assert.throws(() => addEquipment(one, { name: 'Leg press horizontal', number: '3', kind: 'leg-press' }, { id: 'e2', now: 2 }), err => err.code === 'number-taken');
});

test('the list starts with one numbered device per marked machine, never for free weights', () => {
  const list = seedFromKit([], { equipment: ['dumbbell', 'cable'], machines: ['leg-press', 'pec-deck'] }, { idFor: i => 'e' + i, now: 1 });
  assert.deepEqual(list.map(e => [e.number, e.name, e.kind]), [['1', 'Leg press', 'leg-press'], ['2', 'Voador (peck deck)', 'pec-deck'], ['3', 'Polia (cross over)', 'cable']]);
  const again = seedFromKit(list, { equipment: ['cable'], machines: ['leg-press', 'pec-deck', 'smith'] }, { idFor: i => 'n' + i, now: 2 });
  assert.deepEqual(again.slice(3).map(e => [e.number, e.kind]), [['4', 'smith']]);
});

test('the old typed numbers become devices, with the names they had', () => {
  const list = seedFromKit([], { machines: ['leg-press'], numbers: { 'leg-press': ['3', '4'] }, names: { 3: 'Leg press 45°' } }, { idFor: i => 'e' + i, now: 1 });
  assert.deepEqual(list.map(e => [e.number, e.name]), [['3', 'Leg press 45°'], ['4', 'Leg press']]);
});

test('devices can be edited and removed', () => {
  const list = seedFromKit([], { machines: ['leg-press'] }, { idFor: i => 'e' + i, now: 1 });
  const edited = editEquipment(list, 'e0', { name: 'Leg press 45°', number: '10', kind: 'leg-press' });
  assert.deepEqual([edited[0].name, edited[0].number, edited[0].status], ['Leg press 45°', '10', 'OK']);
  assert.throws(() => editEquipment(list, 'nope', { name: 'X1' }), err => err.code === 'not-found');
  assert.deepEqual(removeEquipment(edited, 'e0'), []);
});

test('the app gets the numbers of working devices by type, and the names that say more than the type', () => {
  const devices = [
    { id: 'a', name: 'Leg press 45°', number: '3', kind: 'leg-press', status: 'OK' },
    { id: 'b', name: 'Leg press', number: '4', kind: 'leg-press', status: 'OK' },
    { id: 'c', name: 'Supino', number: '5', kind: 'chest-press', status: 'MANUTENCAO' },
    { id: 'd', name: 'Bebedouro', status: 'OK' }
  ];
  assert.deepEqual(numbersFromDevices(devices), { numbers: { 'leg-press': ['3', '4'] }, names: { 3: 'Leg press 45°' } });
});

test('opening the list fills it from the marked machines once, and deleted devices stay deleted', async () => {
  const h = harness({ id: 'gerente' });
  await h.routes['POST /api/academia/kit']({ url: '/api/academia/kit?gym=alfa', body: { equipment: ['cable'], machines: ['leg-press'] } }, {});
  const first = {};
  await h.routes['GET /api/academia/equipamentos']({ url: '/api/academia/equipamentos?gym=alfa' }, first);
  assert.deepEqual(first.body.equipment.map(e => e.number), ['1', '2']);
  const id = first.body.equipment[0].id;
  const del = {};
  await h.routes['POST /api/academia/equipamentos/excluir']({ url: '/api/academia/equipamentos/excluir?gym=alfa', body: { id } }, del);
  assert.equal(del.code, 200);
  const again = {};
  await h.routes['GET /api/academia/equipamentos']({ url: '/api/academia/equipamentos?gym=alfa' }, again);
  assert.deepEqual(again.body.equipment.map(e => e.number), ['2']);
  assert.deepEqual(publicBrand(h.state.db.gyms[0]).kit.numbers, { cable: ['2'] });
});

test('the manager edits a device and the app sees the new number; reception cannot edit or delete', async () => {
  const h = harness({ id: 'gerente' });
  await h.routes['POST /api/academia/kit']({ url: '/api/academia/kit?gym=alfa', body: { machines: ['leg-press'] } }, {});
  const list = {};
  await h.routes['GET /api/academia/equipamentos']({ url: '/api/academia/equipamentos?gym=alfa' }, list);
  const id = list.body.equipment[0].id;
  const ed = {};
  await h.routes['POST /api/academia/equipamentos/editar']({ url: '/api/academia/equipamentos/editar?gym=alfa', body: { id, name: 'Leg press 45°', number: '34', kind: 'leg-press' } }, ed);
  assert.equal(ed.code, 200);
  assert.deepEqual(publicBrand(h.state.db.gyms[0]).kit.numbers, { 'leg-press': ['34'] });
  assert.deepEqual(publicBrand(h.state.db.gyms[0]).kit.names, { 34: 'Leg press 45°' });
  const rec = harness({ id: 'rec' }, h.state.db.gymEquipment);
  for (const route of ['POST /api/academia/equipamentos/editar', 'POST /api/academia/equipamentos/excluir']) {
    const out = {};
    await rec.routes[route]({ url: '/x?gym=alfa', body: { id, name: 'Outro nome' } }, out);
    assert.equal(out.code, 403);
  }
});
