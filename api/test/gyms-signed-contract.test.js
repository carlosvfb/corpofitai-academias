import test from 'node:test';
import assert from 'node:assert/strict';
import { isSignedPathFor, parseSignedUpload, MAX_SIGNED_BYTES } from '../gyms/signed-contracts.js';
import { contractRoutes } from '../gyms/contract-routes.js';

test('only a file in this gym\'s folder, named for a student, with an accepted type', () => {
  assert.equal(isSignedPathFor('g1', 'contratos/g1/a_1-k3x9.pdf'), true);
  assert.equal(isSignedPathFor('g1', 'contratos/g1/a_1-k3x9.jpg'), true);
  assert.equal(isSignedPathFor('g1', 'contratos/g2/a_1-k3x9.pdf'), false);
  assert.equal(isSignedPathFor('g1', 'contratos/g1/../x.pdf'), false);
  assert.equal(isSignedPathFor('g1', 'contratos/g1/a_1-k3x9.exe'), false);
});

test('an upload record needs a known student, our path, an accepted type and a sane size', () => {
  const students = [{ id: 'a_1', status: 'ACTIVE' }];
  const ok = parseSignedUpload({ studentId: 'a_1', pathname: 'contratos/g1/a_1-k3x9.pdf', contentType: 'application/pdf', size: 1000, fileName: 'contrato.pdf' }, { gymId: 'g1', students });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.fileName, 'contrato.pdf');
  assert.equal(parseSignedUpload({ studentId: 'zz', pathname: 'contratos/g1/zz-k3x9.pdf', contentType: 'application/pdf', size: 10 }, { gymId: 'g1', students }).code, 'not-found');
  assert.equal(parseSignedUpload({ studentId: 'a_1', pathname: 'contratos/g1/b_2-k3x9.pdf', contentType: 'application/pdf', size: 10 }, { gymId: 'g1', students }).code, 'path');
  assert.equal(parseSignedUpload({ studentId: 'a_1', pathname: 'contratos/g1/a_1-k3x9.pdf', contentType: 'text/html', size: 10 }, { gymId: 'g1', students }).code, 'type');
  assert.equal(parseSignedUpload({ studentId: 'a_1', pathname: 'contratos/g1/a_1-k3x9.pdf', contentType: 'application/pdf', size: MAX_SIGNED_BYTES + 1 }, { gymId: 'g1', students }).code, 'size');
});

function harness(role = 'reception') {
  const state = { db: { gyms: [{ id: 'g1', slug: 'alfa', name: 'Alfa', staff: [{ userId: 'u1', role }] }], gymStudents: { g1: [{ id: 'a_1', name: 'Ana', email: 'ana@x.co', status: 'ACTIVE' }] } }, saves: 0 };
  const routes = contractRoutes({
    json: (res, code, body) => { res.code = code; res.body = body; }, readBody: async req => req.body || {},
    readSession: () => ({ id: 'u1' }), isAdmin: () => false, audit: () => {}, db: () => state.db, saveDb: () => { state.saves++; }, now: () => 77
  });
  return { state, routes };
}

test('reception records a signed contract, and the contract list and history show it', async () => {
  const h = harness();
  const res = {};
  await h.routes['POST /api/academia/contrato/assinado']({ url: '/api/academia/contrato/assinado?gym=alfa', body: { studentId: 'a_1', pathname: 'contratos/g1/a_1-k3x9.pdf', contentType: 'application/pdf', size: 1000, fileName: 'Contrato Ana.pdf' } }, res);
  assert.equal(res.code, 200);
  assert.equal(h.state.db.gymSignedContracts.g1.length, 1);
  assert.equal(h.state.db.gymSignedContracts.g1[0].by, 'u1');
  const list = {};
  await h.routes['GET /api/academia/contrato']({ url: '/api/academia/contrato?gym=alfa' }, list);
  assert.deepEqual(list.body.students[0].signed, { count: 1, at: 77, pathname: 'contratos/g1/a_1-k3x9.pdf', fileName: 'Contrato Ana.pdf' });
  const hist = {};
  await h.routes['GET /api/academia/contrato/assinados']({ url: '/api/academia/contrato/assinados?gym=alfa&aluno=a_1' }, hist);
  assert.equal(hist.body.files.length, 1);
});

test('someone outside the gym team cannot record one', async () => {
  const h = harness('professor');
  const res = {};
  await h.routes['POST /api/academia/contrato/assinado']({ url: '/api/academia/contrato/assinado?gym=alfa', body: { studentId: 'a_1', pathname: 'contratos/g1/a_1-k3x9.pdf', contentType: 'application/pdf', size: 1000 } }, res);
  assert.equal(res.code, 403);
  assert.equal(h.state.saves, 0);
});
