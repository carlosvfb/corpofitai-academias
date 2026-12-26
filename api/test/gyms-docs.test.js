// The gym's own contract with the platform (uploaded by the super-admin): rules and the admin route.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGymDoc, addGymDoc, removeGymDoc, gymDocFolder, MAX_GYM_DOCS, MAX_GYM_DOC_BYTES } from '../gyms/gym-docs.js';
import { gymRoutes } from '../gyms/routes.js';

const G = 'g_0123456789abcdef';
const ok = { pathname: `${gymDocFolder(G)}contrato-k1a2.pdf`, fileName: 'Contrato assinado.pdf', size: 1234, contentType: 'application/pdf' };

test('a document must sit in the gym folder, be a PDF or picture, and fit the size', () => {
  const parsed = parseGymDoc(ok, { gymId: G, now: 5, userId: 'u1', id: 'd1' });
  assert.deepEqual(parsed, { ok: true, value: { id: 'd1', pathname: ok.pathname, fileName: 'Contrato assinado.pdf', size: 1234, contentType: 'application/pdf', uploadedAt: 5, uploadedBy: 'u1' } });
  const bad = over => parseGymDoc({ ...ok, ...over }, { gymId: G, now: 5, userId: 'u1', id: 'd1' }).code;
  assert.equal(bad({ pathname: `contratos/g_other/academia/contrato-k1a2.pdf` }), 'doc-path');
  assert.equal(bad({ pathname: `${gymDocFolder(G)}../x.pdf` }), 'doc-path');
  assert.equal(bad({ contentType: 'text/html' }), 'doc-type');
  assert.equal(bad({ pathname: `${gymDocFolder(G)}contrato-k1a2.png` }), 'doc-type');
  assert.equal(bad({ size: MAX_GYM_DOC_BYTES + 1 }), 'doc-size');
  assert.equal(bad({ size: 0 }), 'doc-size');
  assert.equal(parseGymDoc({ ...ok, fileName: '<script>a</script>.pdf' }, { gymId: G, now: 5, userId: 'u1', id: 'd1' }).value.fileName, 'scriptascript.pdf');
});

test('documents are kept newest first, up to the limit, and removed by id', () => {
  let docs = [];
  for (let i = 0; i < MAX_GYM_DOCS + 2; i++) docs = addGymDoc(docs, { id: 'd' + i, uploadedAt: i }).docs;
  assert.equal(docs.length, MAX_GYM_DOCS);
  assert.equal(docs[0].id, 'd' + (MAX_GYM_DOCS + 1));
  const { docs: after, removed } = removeGymDoc(docs, docs[1].id);
  assert.equal(after.length, MAX_GYM_DOCS - 1);
  assert.equal(removed.id, docs[1].id);
  assert.equal(removeGymDoc(docs, 'nope').removed, null);
  // The ones pushed out by the limit come back, so the panel deletes their files.
  assert.deepEqual(addGymDoc(docs, { id: 'new', uploadedAt: 99 }).dropped.map(d => d.id), [docs[docs.length - 1].id]);
});

function harness() {
  const state = { gyms: [{ id: G, slug: 'alfa', name: 'Alfa', status: 'active' }] };
  const audits = [];
  const routes = gymRoutes({
    json: (res, status, body) => { res.status = status; res.body = body; },
    readBody: async req => req.body,
    requireAdmin: (req, res) => (req.admin ? { id: 'admin1' } : (res.status = 403, res.body = { error: 'admin' }, null)),
    audit: (_req, action, info) => audits.push([action, info.msg]),
    db: () => state, saveDb: () => {}, now: () => 77
  });
  const call = async (body, admin = true) => { const res = {}; await routes['POST /api/admin/academias/documentos']({ body, admin }, res); return res; };
  return { state, audits, call };
}

test('only the admin adds and removes a gym document, and each change is audited', async () => {
  const h = harness();
  assert.equal((await h.call({ id: G, add: ok }, false)).status, 403);
  const added = await h.call({ id: G, add: ok });
  assert.equal(added.status, 200);
  const doc = added.body.gym.documents[0];
  assert.equal(doc.fileName, 'Contrato assinado.pdf');
  assert.equal(doc.uploadedBy, 'admin1');
  assert.deepEqual(added.body.dropped, []);
  assert.deepEqual(h.audits[0], ['admin.academia.documento', 'Alfa: Contrato assinado.pdf']);

  assert.equal((await h.call({ id: G, add: { ...ok, pathname: 'apks/x.pdf' } })).body.code, 'doc-path');
  assert.equal((await h.call({ id: 'g_nope', add: ok })).status, 404);
  assert.equal((await h.call({ id: G, remove: 'nope' })).status, 404);

  const removed = await h.call({ id: G, remove: doc.id });
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.body.gym.documents, []);
  assert.equal(removed.body.removed.pathname, ok.pathname);
  assert.equal(h.audits[1][0], 'admin.academia.documento.remove');
  assert.equal((await h.call({ id: G })).body.code, 'doc');
});
