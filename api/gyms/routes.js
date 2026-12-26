/* Rotas do painel super-admin para as academias (/api/admin/academias). Só admins do servidor.
 * A lista fica em `db.gyms` e é salva pelo mesmo saveDb que guarda os demais dados. */
import crypto from 'node:crypto';
import { parseGym, addGym, patchGym, findGym } from './registry.js';
import { parseApk } from './apk.js';
import { parseGymDoc, addGymDoc, removeGymDoc } from './gym-docs.js';

export function gymRoutes({ json, readBody, requireAdmin, audit, db, saveDb, now = Date.now }) {
  const newId = () => 'g_' + crypto.randomBytes(8).toString('hex');
  const fail = (res, err) => json(res, err.code === 'not-found' ? 404 : 400, { error: err.message, code: err.code });

  return {
    'GET /api/admin/academias': async (req, res) => {
      if (!requireAdmin(req, res)) return;
      json(res, 200, { gyms: db().gyms });
    },

    'POST /api/admin/academias': async (req, res) => {
      const user = requireAdmin(req, res);
      if (!user) return;
      const body = await readBody(req);
      const parsed = parseGym(body || {});
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      try {
        const out = addGym(db().gyms, parsed.value, { id: newId(), now: now() });
        db().gyms = out.gyms;
        saveDb();
        audit(req, 'admin.academia.create', { user, msg: out.gym.name });
        json(res, 200, { ok: true, gym: out.gym });
      } catch (err) { fail(res, err); }
    },

    'POST /api/admin/academias/update': async (req, res) => {
      const user = requireAdmin(req, res);
      if (!user) return;
      const body = await readBody(req);
      const id = typeof body?.id === 'string' ? body.id : '';
      const current = findGym(db().gyms, id);
      if (!current) return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      const parsed = parseGym({ ...current, ...(body || {}) }, { current });
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      try {
        const out = patchGym(db().gyms, id, parsed.value, { now: now() });
        db().gyms = out.gyms;
        saveDb();
        audit(req, 'admin.academia.update', { user, msg: out.gym.name });
        json(res, 200, { ok: true, gym: out.gym });
      } catch (err) { fail(res, err); }
    },

    // O registro do APK da academia (gyms/apk.js). O arquivo já está no Vercel Blob: o painel o enviou
    // e conferiu antes de chamar aqui. `apk: null` apaga o registro (o painel apaga o arquivo).
    'POST /api/admin/academias/apk': async (req, res) => {
      const user = requireAdmin(req, res);
      if (!user) return;
      const body = await readBody(req);
      const id = typeof body?.id === 'string' ? body.id : '';
      const current = findGym(db().gyms, id);
      if (!current) return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      const parsed = parseApk(body?.apk === undefined ? undefined : body.apk, { gymId: current.id, now: now(), userId: user.id });
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      const previous = current.apk || null;
      const { apk: _drop, ...rest } = current;
      const gym = parsed.value ? { ...rest, apk: parsed.value, updatedAt: now() } : { ...rest, updatedAt: now() };
      db().gyms = db().gyms.map(g => (g.id === id ? gym : g));
      saveDb();
      audit(req, parsed.value ? 'admin.academia.apk' : 'admin.academia.apk.remove', { user, msg: `${current.name}${parsed.value?.version ? ' ' + parsed.value.version : ''}` });
      // O caminho anterior volta para o painel apagar o arquivo substituído do Blob.
      json(res, 200, { ok: true, gym, previous });
    },

    // O contrato da academia com a plataforma (e aditivos): registrar um envio ou tirar um. O painel
    // apaga do Blob os arquivos que voltam em `removed` / `dropped`.
    'POST /api/admin/academias/documentos': async (req, res) => {
      const user = requireAdmin(req, res);
      if (!user) return;
      const body = await readBody(req);
      const id = typeof body?.id === 'string' ? body.id : '';
      const current = findGym(db().gyms, id);
      if (!current) return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      let documents;
      let out;
      if (body?.add !== undefined) {
        const parsed = parseGymDoc(body.add, { gymId: current.id, now: now(), userId: user.id, id: 'd_' + crypto.randomBytes(6).toString('hex') });
        if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
        const added = addGymDoc(current.documents, parsed.value);
        documents = added.docs;
        out = { dropped: added.dropped };
        audit(req, 'admin.academia.documento', { user, msg: `${current.name}: ${parsed.value.fileName}` });
      } else if (typeof body?.remove === 'string') {
        const taken = removeGymDoc(current.documents, body.remove);
        if (!taken.removed) return json(res, 404, { error: 'documento não encontrado', code: 'not-found' });
        documents = taken.docs;
        out = { removed: taken.removed };
        audit(req, 'admin.academia.documento.remove', { user, msg: `${current.name}: ${taken.removed.fileName}` });
      } else {
        return json(res, 400, { error: 'envie add ou remove', code: 'doc' });
      }
      const gym = { ...current, documents, updatedAt: now() };
      db().gyms = db().gyms.map(g => (g.id === id ? gym : g));
      saveDb();
      json(res, 200, { ok: true, gym, ...out });
    }
  };
}
