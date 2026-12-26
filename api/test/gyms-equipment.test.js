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
  assert.deepEqual(read.body.kit, { equipment: ['dumbbell', 'bench'], machines: ['leg-press'] });
  assert.ok(read.body.options.machines.length > 20);
  assert.deepEqual(publicBrand(h.state.db.gyms[0]).kit, { equipment: ['dumbbell', 'bench'], machines: ['leg-press'] });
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

test('the manager saves machine numbers, saving the kit keeps them, and the app gets them', async () => {
  const h = harness({ id: 'gerente' });
  await h.routes['POST /api/academia/kit']({ url: '/api/academia/kit?gym=alfa', body: { equipment: ['cable'], machines: ['leg-press'] } }, {});
  const nums = {};
  await h.routes['POST /api/academia/kit/numeros']({ url: '/api/academia/kit/numeros?gym=alfa', body: { numbers: { 'leg-press': ['34', '35'], cable: ['12'] } } }, nums);
  assert.equal(nums.code, 200);
  await h.routes['POST /api/academia/kit']({ url: '/api/academia/kit?gym=alfa', body: { equipment: ['cable', 'bench'], machines: ['leg-press'] } }, {});
  assert.deepEqual(publicBrand(h.state.db.gyms[0]).kit.numbers, { 'leg-press': ['34', '35'], cable: ['12'] });
  const rec = harness({ id: 'rec' });
  const denied = {};
  await rec.routes['POST /api/academia/kit/numeros']({ url: '/api/academia/kit/numeros?gym=alfa', body: { numbers: {} } }, denied);
  assert.equal(denied.code, 403);
});

test('each machine number can carry its own name, kept only for numbers in use', async () => {
  const { cleanNumberNames } = await import('../gyms/kit.js');
  const numbers = { 'leg-press': ['3', '4'] };
  assert.deepEqual(cleanNumberNames({ 3: ' Leg press 45° ', 4: 'Leg press horizontal', 9: 'Sobra', 5: 7 }, numbers),
    { 3: 'Leg press 45°', 4: 'Leg press horizontal' });
  assert.equal(cleanNumberNames({ 3: 'x'.repeat(80) }, numbers)[3].length, 40);
  assert.deepEqual(cleanNumberNames('junk', numbers), {});
  const h = harness({ id: 'gerente' });
  await h.routes['POST /api/academia/kit']({ url: '/api/academia/kit?gym=alfa', body: { machines: ['leg-press'] } }, {});
  const out = {};
  await h.routes['POST /api/academia/kit/numeros']({ url: '/api/academia/kit/numeros?gym=alfa', body: { numbers, names: { 3: 'Leg press 45°' } } }, out);
  assert.equal(out.code, 200);
  assert.deepEqual(kitOf(h.state.db.gyms[0]).names, { 3: 'Leg press 45°' });
});
