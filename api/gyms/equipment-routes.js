/* Rotas dos equipamentos da academia (/api/academia/equipamentos). Toda a equipe lê e marca a
 * situação de um aparelho; só o gerente (ou admin do servidor) cadastra aparelhos novos.
 * Dados em db.gymEquipment[gymId]. */
import crypto from 'node:crypto';
import { canManageGym } from './access.js';
import { isGymManager } from './plan-routes.js';
import { parseEquipment, addEquipment, setEquipmentStatus } from './equipment.js';
import { KIT_EQUIPMENT, KIT_MACHINES, KIT_GROUPS, cleanKit, cleanNumbers, cleanNumberNames, kitOf } from './kit.js';

export function equipmentRoutes({ json, readBody, readSession, isAdmin, audit, db, saveDb, now = Date.now }) {
  const gymFor = req => {
    const slug = new URL(req.url, 'http://x').searchParams.get('gym') || '';
    return db().gyms.find(g => g.slug === slug) || null;
  };
  const guard = (req, res) => {
    const user = readSession(req);
    if (!user) { json(res, 401, { error: 'not signed in' }); return null; }
    const gym = gymFor(req);
    if (!gym) { json(res, 404, { error: 'academia não encontrada', code: 'not-found' }); return null; }
    if (!canManageGym({ user, gym, isAdmin })) { json(res, 403, { error: 'forbidden' }); return null; }
    return { user, gym };
  };
  const list = gymId => db().gymEquipment?.[gymId] || [];
  const saveList = (gymId, items) => {
    db().gymEquipment = { ...(db().gymEquipment || {}), [gymId]: items };
    saveDb();
  };

  return {
    'GET /api/academia/equipamentos': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      json(res, 200, { equipment: list(ctx.gym.id) });
    },

    'POST /api/academia/equipamentos': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      if (!isGymManager({ user: ctx.user, gym: ctx.gym, isAdmin })) return json(res, 403, { error: 'só o gerente cadastra aparelhos', code: 'forbidden' });
      const parsed = parseEquipment(await readBody(req) || {});
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      try {
        const out = addEquipment(list(ctx.gym.id), parsed.value, { id: 'eq_' + crypto.randomBytes(6).toString('hex'), now: now() });
        saveList(ctx.gym.id, out.list);
        audit(req, 'academia.equipamento.criar', { user: ctx.user, msg: `${ctx.gym.slug}: ${parsed.value.name}` });
        json(res, 200, { ok: true, item: out.item });
      } catch (err) { json(res, 400, { error: err.message, code: err.code }); }
    },

    'POST /api/academia/equipamentos/situacao': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      try {
        saveList(ctx.gym.id, setEquipmentStatus(list(ctx.gym.id), body.id, body.status));
        audit(req, 'academia.equipamento.situacao', { user: ctx.user, msg: `${ctx.gym.slug}: ${body.id} -> ${body.status}` });
        json(res, 200, { ok: true });
      } catch (err) { json(res, err.code === 'not-found' ? 404 : 400, { error: err.message, code: err.code }); }
    },

    // O que a academia tem (kit.js): a lista para marcar e o que já está marcado. Toda a equipe lê.
    'GET /api/academia/kit': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      json(res, 200, {
        options: { equipment: KIT_EQUIPMENT, machines: KIT_MACHINES, groups: KIT_GROUPS },
        kit: kitOf(ctx.gym) || { equipment: [], machines: [] }
      });
    },

    // Os números das máquinas (o que está colado em cada aparelho). Só o gerente salva.
    'POST /api/academia/kit/numeros': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      if (!isGymManager({ user: ctx.user, gym: ctx.gym, isAdmin })) return json(res, 403, { error: 'só o gerente muda os números das máquinas', code: 'forbidden' });
      const kit = cleanKit(ctx.gym.kit || {});
      const body = await readBody(req) || {};
      const numbers = cleanNumbers(body.numbers, kit);
      const names = cleanNumberNames(body.names, numbers);
      db().gyms = db().gyms.map(g => (g.id === ctx.gym.id ? { ...g, kit: { ...(g.kit || {}), ...kit, numbers, names, updatedAt: now() } } : g));
      saveDb();
      audit(req, 'academia.kit.numeros', { user: ctx.user, msg: `${ctx.gym.slug}: ${Object.values(numbers).flat().length} números` });
      json(res, 200, { ok: true, numbers, names });
    },

    // Só o gerente salva. Nada marcado = sem filtro: o app mostra todos os exercícios.
    'POST /api/academia/kit': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      if (!isGymManager({ user: ctx.user, gym: ctx.gym, isAdmin })) return json(res, 403, { error: 'só o gerente muda os equipamentos', code: 'forbidden' });
      const kit = cleanKit(await readBody(req) || {});
      // Os números das máquinas continuam (só os dos itens que seguem marcados).
      const numbers = cleanNumbers(ctx.gym.kit?.numbers, kit);
      const names = cleanNumberNames(ctx.gym.kit?.names, numbers);
      db().gyms = db().gyms.map(g => (g.id === ctx.gym.id ? { ...g, kit: { ...kit, ...(Object.keys(numbers).length ? { numbers } : {}), ...(Object.keys(names).length ? { names } : {}), updatedAt: now() } } : g));
      saveDb();
      audit(req, 'academia.kit', { user: ctx.user, msg: `${ctx.gym.slug}: ${kit.equipment.length} equipamentos, ${kit.machines.length} máquinas` });
      json(res, 200, { ok: true, kit });
    }
  };
}
