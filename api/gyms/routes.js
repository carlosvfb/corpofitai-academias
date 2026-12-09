/* Rotas do painel super-admin para as academias (/api/admin/academias). Só admins do servidor.
 * A lista fica em `db.gyms` e é salva pelo mesmo saveDb que guarda os demais dados. */
import crypto from 'node:crypto';
import { parseGym, addGym, patchGym, findGym } from './registry.js';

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
    }
  };
}
