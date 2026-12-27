// The maintenance role: who sees and changes the devices, the status history, what the app gets
// (public, no internal notes) and the problems students report from the app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, PANEL_ROLES, canManageGym, canMaintainGym } from '../gyms/access.js';
import { canChangeStaff } from '../gyms/staff-rules.js';
import { setEquipmentStatus, parseStatusChange, publicMaintenance } from '../gyms/equipment.js';
import { parseReport, openReportsFor } from '../gyms/maintenance.js';
import { equipmentRoutes } from '../gyms/equipment-routes.js';

const isAdmin = u => u.id === 'owner';
const GYM = { id: 'g1', slug: 'alfa', status: 'active', staff: [{ userId: 'gerente', role: 'manager' }, { userId: 'rec', role: 'reception' }, { userId: 'mec', role: 'maintenance' }] };

test('maintenance is a panel role that sees the devices and nothing else of the gym', () => {
  assert.ok(ROLES.includes('maintenance'));
  assert.ok(PANEL_ROLES.includes('maintenance'));
  assert.equal(canManageGym({ user: { id: 'mec' }, gym: GYM, isAdmin }), false, 'no students, payments or contracts');
  for (const id of ['mec', 'rec', 'gerente', 'owner']) assert.equal(canMaintainGym({ user: { id }, gym: GYM, isAdmin }), true, id);
  assert.equal(canMaintainGym({ user: { id: 'aluno' }, gym: GYM, isAdmin }), false);
});

test('the manager adds and removes maintenance; maintenance manages no one', () => {
  assert.equal(canChangeStaff({ actor: { id: 'gerente' }, gym: GYM, isAdmin, action: 'add', targetRole: 'maintenance' }), true);
  assert.equal(canChangeStaff({ actor: { id: 'mec' }, gym: GYM, isAdmin, action: 'add', targetRole: 'reception' }), false);
});

test('a status change carries a reason and a return date, and going back to OK clears them', () => {
  assert.deepEqual(parseStatusChange({ status: 'MANUTENCAO', note: '  cabo rompido ', eta: '2027-01-05' }).value, { status: 'MANUTENCAO', note: 'cabo rompido', eta: '2027-01-05' });
  assert.equal(parseStatusChange({ status: 'MANUTENCAO', eta: '05/01/2027' }).code, 'eta');
  assert.equal(parseStatusChange({ status: 'MANUTENCAO', note: 'x'.repeat(301) }).code, 'note');
  assert.equal(parseStatusChange({ status: 'QUEBRADO' }).code, 'status');
  assert.deepEqual(parseStatusChange({ status: 'OK', note: 'ok', eta: '2027-01-05' }).value, { status: 'OK', note: 'ok', eta: '' });

  const list = [{ id: 'e1', name: 'Leg 45', number: '12', kind: 'leg-press', status: 'OK' }];
  const down = setEquipmentStatus(list, 'e1', 'MANUTENCAO', { note: 'cabo', eta: '2027-01-05', at: 5, by: 'mec' });
  assert.deepEqual(down[0], { id: 'e1', name: 'Leg 45', number: '12', kind: 'leg-press', status: 'MANUTENCAO', statusNote: 'cabo', statusEta: '2027-01-05', statusAt: 5, statusBy: 'mec' });
  const back = setEquipmentStatus(down, 'e1', 'OK', { at: 9, by: 'mec' });
  assert.deepEqual(back[0], { id: 'e1', name: 'Leg 45', number: '12', kind: 'leg-press', status: 'OK', statusAt: 9, statusBy: 'mec' });
});

test('the app gets the stopped devices in number order, with their type, without the internal note', () => {
  const list = [
    { id: 'e1', name: 'Leg 45', number: '12', kind: 'leg-press', status: 'MANUTENCAO', statusNote: 'motor', statusEta: '2027-01-05', statusAt: 5 },
    { id: 'e2', name: 'Esteira', number: '3', kind: 'treadmill', status: 'FORA', statusAt: 6 },
    { id: 'e3', name: 'Cross', number: '7', kind: 'cable', status: 'OK' },
    { id: 'e4', name: 'Sem tipo', status: 'MANUTENCAO' }
  ];
  assert.deepEqual(publicMaintenance(list), [
    { number: '3', name: 'Esteira', kind: 'treadmill', status: 'FORA', eta: '', since: 6 },
    { number: '12', name: 'Leg 45', kind: 'leg-press', status: 'MANUTENCAO', eta: '2027-01-05', since: 5 }
  ]);
});

test('a student report needs a number or a device and a short text', () => {
  assert.deepEqual(parseReport({ number: ' 12 ', text: ' fazendo barulho ' }).value, { number: '12', text: 'fazendo barulho' });
  assert.equal(parseReport({ number: '', text: 'x' }).code, 'number');
  assert.equal(parseReport({ number: '12', text: '' }).code, 'text');
  assert.equal(parseReport({ number: '12', text: 'x'.repeat(301) }).code, 'text');
  assert.deepEqual(openReportsFor([{ id: 'r1', status: 'open' }, { id: 'r2', status: 'resolved' }]).map(r => r.id), ['r1']);
});

function harness(sessionUser, { equipment, students = [] } = {}) {
  const state = {
    db: { gyms: [GYM], gymEquipment: { g1: equipment || [{ id: 'e1', name: 'Leg 45', number: '12', kind: 'leg-press', status: 'OK' }, { id: 'e2', name: 'Leg 2', number: '13', kind: 'leg-press', status: 'OK' }] }, gymStudents: { g1: students }, users: [] },
    audits: []
  };
  const routes = equipmentRoutes({
    json: (res, code, obj) => { res.code = code; res.body = obj; },
    readBody: async req => req.body || {},
    readSession: () => sessionUser,
    isAdmin,
    audit: (_r, action) => state.audits.push(action),
    db: () => state.db,
    saveDb: () => {},
    now: () => 100
  });
  const call = async (key, url, body) => { const res = {}; await routes[key]({ url, body }, res); return res; };
  return { state, call };
}

test('maintenance lists the devices and changes a status, which lands in the history with who and why', async () => {
  const h = harness({ id: 'mec', name: 'Zé da manutenção' });
  assert.equal((await h.call('GET /api/academia/equipamentos', '/x?gym=alfa')).code, 200);
  const sit = await h.call('POST /api/academia/equipamentos/situacao', '/x?gym=alfa', { id: 'e1', status: 'MANUTENCAO', note: 'cabo rompido', eta: '2027-01-05' });
  assert.equal(sit.code, 200);
  const dev = h.state.db.gymEquipment.g1[0];
  assert.equal(dev.status, 'MANUTENCAO');
  assert.equal(dev.statusBy, 'mec');
  // The app's numbers keep only the working one of that type.
  assert.deepEqual(h.state.db.gyms[0].kit.numbers, { 'leg-press': ['13'] });
  const hist = await h.call('GET /api/academia/equipamentos/historico', '/x?gym=alfa&id=e1');
  assert.deepEqual(hist.body.history.map(e => [e.from, e.to, e.note, e.eta, e.byName]), [['OK', 'MANUTENCAO', 'cabo rompido', '2027-01-05', 'Zé da manutenção']]);
  // Same status again with nothing new is not a new history line.
  await h.call('POST /api/academia/equipamentos/situacao', '/x?gym=alfa', { id: 'e1', status: 'MANUTENCAO', note: 'cabo rompido', eta: '2027-01-05' });
  assert.equal(h.state.db.gymEquipmentLog.g1.length, 1);
});

test('maintenance cannot register, edit or delete devices, nor touch the kit or students', async () => {
  const h = harness({ id: 'mec' });
  assert.equal((await h.call('POST /api/academia/equipamentos', '/x?gym=alfa', { name: 'Nova' })).code, 403);
  assert.equal((await h.call('POST /api/academia/equipamentos/excluir', '/x?gym=alfa', { id: 'e1' })).code, 403);
  assert.equal((await h.call('POST /api/academia/kit', '/x?gym=alfa', {})).code, 403);
});

test('the app reads the stopped devices without signing in; a paused or unknown gym is 404', async () => {
  const h = harness(null, { equipment: [{ id: 'e1', name: 'Leg 45', number: '12', kind: 'leg-press', status: 'FORA', statusNote: 'segredo' }] });
  const res = await h.call('GET /api/academia/manutencao', '/x?slug=alfa');
  assert.equal(res.code, 200);
  assert.equal(res.body.down[0].number, '12');
  assert.ok(!JSON.stringify(res.body).includes('segredo'));
  assert.equal((await h.call('GET /api/academia/manutencao', '/x?slug=nada')).code, 404);
});

test('a student reports a problem; maintenance sees it, marks the device and resolves it', async () => {
  const students = [{ id: 'a1', name: 'Ana', email: 'ana@x.com', status: 'ACTIVE' }];
  const aluno = harness({ id: 'u-ana', email: 'ANA@x.com', name: 'Ana' }, { students });
  const sent = await aluno.call('POST /api/academia/aparelho/avisar', '/x?gym=alfa', { number: '12', text: 'pino da carga solto' });
  assert.equal(sent.code, 200);
  // The same student reporting the same machine again while it is open does not pile up.
  await aluno.call('POST /api/academia/aparelho/avisar', '/x?gym=alfa', { number: '12', text: 'de novo' });
  assert.equal(aluno.state.db.gymEquipmentReports.g1.length, 1);
  assert.equal((await aluno.call('GET /api/academia/equipamentos/avisos', '/x?gym=alfa')).code, 403, 'students do not read the reports');

  const stranger = harness({ id: 'u-x', email: 'x@x.com' }, { students });
  assert.equal((await stranger.call('POST /api/academia/aparelho/avisar', '/x?gym=alfa', { number: '12', text: 'x' })).code, 403);

  const mec = harness({ id: 'mec', name: 'Zé' }, { students });
  mec.state.db.gymEquipmentReports = aluno.state.db.gymEquipmentReports;
  const list = await mec.call('GET /api/academia/equipamentos/avisos', '/x?gym=alfa');
  assert.equal(list.body.reports[0].text, 'pino da carga solto');
  assert.equal(list.body.reports[0].deviceId, 'e1');
  assert.equal(list.body.reports[0].studentName, 'Ana');
  const done = await mec.call('POST /api/academia/equipamentos/avisos/resolver', '/x?gym=alfa', { id: list.body.reports[0].id, answer: 'apertado' });
  assert.equal(done.code, 200);
  assert.equal(mec.state.db.gymEquipmentReports.g1[0].status, 'resolved');
  assert.equal(mec.state.db.gymEquipmentReports.g1[0].answer, 'apertado');
});

/* ---------- cores das etiquetas, escolhidas pela academia ---------- */
import { parseLabelColors } from '../gyms/equipment.js';

test('label colours are three hex colours, or null to go back to the gym brand', () => {
  assert.deepEqual(parseLabelColors({ bg: '#0B2A5B', number: '#ffd400', text: '#ffffff' }).value, { bg: '#0b2a5b', number: '#ffd400', text: '#ffffff' });
  assert.equal(parseLabelColors({ bg: 'azul', number: '#ffd400', text: '#ffffff' }).code, 'color');
  assert.equal(parseLabelColors({ bg: '#000000', number: '#ffd400' }).code, 'color');
  assert.deepEqual(parseLabelColors(null), { ok: true, value: null });
});

test('only the manager saves the label colours; staff read them with the devices', async () => {
  const rec = harness({ id: 'rec' });
  assert.equal((await rec.call('POST /api/academia/etiquetas/cores', '/x?gym=alfa', { bg: '#000000', number: '#ffffff', text: '#ffffff' })).code, 403);
  const boss = harness({ id: 'gerente' });
  const saved = await boss.call('POST /api/academia/etiquetas/cores', '/x?gym=alfa', { bg: '#0B2A5B', number: '#ffd400', text: '#ffffff' });
  assert.equal(saved.code, 200);
  assert.deepEqual(boss.state.db.gyms[0].labelColors, { bg: '#0b2a5b', number: '#ffd400', text: '#ffffff' });
  const list = await boss.call('GET /api/academia/equipamentos', '/x?gym=alfa');
  assert.deepEqual(list.body.labelColors, { bg: '#0b2a5b', number: '#ffd400', text: '#ffffff' });
  await boss.call('POST /api/academia/etiquetas/cores', '/x?gym=alfa', null);
  assert.equal(boss.state.db.gyms[0].labelColors, undefined);
  assert.equal((await boss.call('GET /api/academia/equipamentos', '/x?gym=alfa')).body.labelColors, null);
});
