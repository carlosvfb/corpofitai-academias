/* Rotas dos equipamentos da academia (/api/academia/equipamentos). Toda a equipe lê e marca a
 * situação de um aparelho; só o gerente (ou admin do servidor) cadastra aparelhos novos.
 * Dados em db.gymEquipment[gymId]. */
import crypto from 'node:crypto';
import { canManageGym } from './access.js';
import { isGymManager } from './plan-routes.js';
import { parseEquipment, addEquipment, editEquipment, removeEquipment, setEquipmentStatus, seedFromKit, numbersFromDevices, nextNumber, NUMBERABLE } from './equipment.js';
import { KIT_EQUIPMENT, KIT_MACHINES, KIT_GROUPS, cleanKit, kitOf } from './kit.js';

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
  const newId = () => 'eq_' + crypto.randomBytes(6).toString('hex');
  const gymById = id => db().gyms.find(g => g.id === id);
  const setKit = (gymId, kit) => { db().gyms = db().gyms.map(g => (g.id === gymId ? { ...g, kit } : g)); };
  // A lista de aparelhos manda nos números que o app mostra: cada mudança copia para o kit.
  const saveList = (gymId, items, kitPatch = {}) => {
    db().gymEquipment = { ...(db().gymEquipment || {}), [gymId]: items };
    const { numbers, names } = numbersFromDevices(items);
    setKit(gymId, { ...(gymById(gymId)?.kit || {}), ...kitPatch, numbers, names, updatedAt: now() });
    saveDb();
  };
  // Na primeira vez, a lista já vem com um aparelho numerado para cada máquina marcada.
  const seededList = gym => {
    const current = list(gym.id);
    const kit = gym.kit || {};
    if (kit.seeded || !(kit.machines?.length || kit.equipment?.length)) return current;
    const items = seedFromKit(current, kit, { idFor: newId, now: now() });
    saveList(gym.id, items, { seeded: true });
    return items;
  };
  const managerOnly = (ctx, res, what) => {
    if (isGymManager({ user: ctx.user, gym: ctx.gym, isAdmin })) return true;
    json(res, 403, { error: `só o gerente ${what}`, code: 'forbidden' });
    return false;
  };

  return {
    'GET /api/academia/equipamentos': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      json(res, 200, { equipment: seededList(ctx.gym), kinds: NUMBERABLE.map(({ id, label, group }) => ({ id, label, group })), nextNumber: nextNumber(list(ctx.gym.id)) });
    },

    'POST /api/academia/equipamentos': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      if (!isGymManager({ user: ctx.user, gym: ctx.gym, isAdmin })) return json(res, 403, { error: 'só o gerente cadastra aparelhos', code: 'forbidden' });
      const parsed = parseEquipment(await readBody(req) || {});
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      try {
        const out = addEquipment(list(ctx.gym.id), parsed.value, { id: newId(), now: now() });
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

    'POST /api/academia/equipamentos/editar': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx || !managerOnly(ctx, res, 'edita aparelhos')) return;
      const body = await readBody(req) || {};
      const parsed = parseEquipment(body);
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      try {
        saveList(ctx.gym.id, editEquipment(list(ctx.gym.id), body.id, parsed.value));
        audit(req, 'academia.equipamento.editar', { user: ctx.user, msg: `${ctx.gym.slug}: ${body.id} -> ${parsed.value.number || '-'} ${parsed.value.name}` });
        json(res, 200, { ok: true });
      } catch (e) { json(res, e.code === 'not-found' ? 404 : 400, { error: e.message, code: e.code }); }
    },

    'POST /api/academia/equipamentos/excluir': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx || !managerOnly(ctx, res, 'exclui aparelhos')) return;
      const body = await readBody(req) || {};
      try {
        saveList(ctx.gym.id, removeEquipment(list(ctx.gym.id), body.id));
        audit(req, 'academia.equipamento.excluir', { user: ctx.user, msg: `${ctx.gym.slug}: ${body.id}` });
        json(res, 200, { ok: true });
      } catch (e) { json(res, e.code === 'not-found' ? 404 : 400, { error: e.message, code: e.code }); }
    },

    // Só o gerente salva. Nada marcado = sem filtro: o app mostra todos os exercícios.
    'POST /api/academia/kit': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx) return;
      if (!isGymManager({ user: ctx.user, gym: ctx.gym, isAdmin })) return json(res, 403, { error: 'só o gerente muda os equipamentos', code: 'forbidden' });
      const kit = cleanKit(await readBody(req) || {});
      // Máquinas recém-marcadas ganham um aparelho numerado na lista (as que já tinham, não).
      const old = ctx.gym.kit || {};
      const before = new Set([...(old.machines || []), ...(old.equipment || [])]);
      const fresh = old.seeded ? { machines: kit.machines.filter(id => !before.has(id)), equipment: kit.equipment.filter(id => !before.has(id)) } : { ...kit, numbers: old.numbers, names: old.names };
      setKit(ctx.gym.id, { ...kit, updatedAt: now() });
      saveList(ctx.gym.id, seedFromKit(list(ctx.gym.id), fresh, { idFor: newId, now: now() }), { seeded: true });
      audit(req, 'academia.kit', { user: ctx.user, msg: `${ctx.gym.slug}: ${kit.equipment.length} equipamentos, ${kit.machines.length} máquinas` });
      json(res, 200, { ok: true, kit });
    }
  };
}
