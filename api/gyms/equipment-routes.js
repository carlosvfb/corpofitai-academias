/* Rotas dos equipamentos da academia (/api/academia/equipamentos). Gerente, recepção e manutenção
 * leem a lista e marcam a situação de um aparelho (com motivo, previsão e histórico); só o gerente
 * (ou admin do servidor) cadastra, edita e exclui. Os alunos avisam problemas pelo app, e o app lê
 * os aparelhos parados sem login (GET /api/academia/manutencao).
 * Dados em db.gymEquipment[gymId], db.gymEquipmentLog[gymId] e db.gymEquipmentReports[gymId]. */
import crypto from 'node:crypto';
import { canManageGym, canMaintainGym } from './access.js';
import { isGymManager } from './plan-routes.js';
import { parseEquipment, addEquipment, editEquipment, removeEquipment, setEquipmentStatus, parseStatusChange, publicMaintenance, parseLabelColors, seedFromKit, numbersFromDevices, nextNumber, NUMBERABLE } from './equipment.js';
import { appendLog, historyOf, parseReport, openReportsFor, appendReport, resolveReport } from './maintenance.js';
import { KIT_EQUIPMENT, KIT_MACHINES, KIT_GROUPS, cleanKit, kitOf } from './kit.js';

export function equipmentRoutes({ json, readBody, readSession, isAdmin, audit, db, saveDb, now = Date.now }) {
  const gymFor = req => {
    const slug = new URL(req.url, 'http://x').searchParams.get('gym') || '';
    return db().gyms.find(g => g.slug === slug) || null;
  };
  const guardWith = allowed => (req, res) => {
    const user = readSession(req);
    if (!user) { json(res, 401, { error: 'not signed in' }); return null; }
    const gym = gymFor(req);
    if (!gym) { json(res, 404, { error: 'academia não encontrada', code: 'not-found' }); return null; }
    if (!allowed({ user, gym, isAdmin })) { json(res, 403, { error: 'forbidden' }); return null; }
    return { user, gym };
  };
  // Gerente e recepção: cadastro, kit. Mais a manutenção: a lista, a situação, o histórico e os avisos.
  const guard = guardWith(canManageGym);
  const maintainGuard = guardWith(canMaintainGym);
  const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
  const lower = s => String(s || '').trim().toLowerCase();
  const nameOf = user => user.name || user.email || '';
  const logOf = gymId => db().gymEquipmentLog?.[gymId] || [];
  const reportsOf = gymId => db().gymEquipmentReports?.[gymId] || [];
  const setLog = (gymId, rows) => { db().gymEquipmentLog = { ...(db().gymEquipmentLog || {}), [gymId]: rows }; };
  const setReports = (gymId, rows) => { db().gymEquipmentReports = { ...(db().gymEquipmentReports || {}), [gymId]: rows }; };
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
      const ctx = maintainGuard(req, res);
      if (!ctx) return;
      json(res, 200, { equipment: seededList(ctx.gym), kinds: NUMBERABLE.map(({ id, label, group }) => ({ id, label, group })), nextNumber: nextNumber(list(ctx.gym.id)), labelColors: ctx.gym.labelColors || null });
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
      const ctx = maintainGuard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const parsed = parseStatusChange(body);
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      const before = list(ctx.gym.id).find(e => e.id === body.id);
      if (!before) return json(res, 404, { error: 'aparelho não encontrado', code: 'not-found' });
      const { status, note, eta } = parsed.value;
      // Mesma situação, mesmo motivo e mesma previsão: nada mudou, nada entra no histórico.
      if (before.status === status && (before.statusNote || '') === (status === 'OK' ? '' : note) && (before.statusEta || '') === eta) return json(res, 200, { ok: true, unchanged: true });
      saveList(ctx.gym.id, setEquipmentStatus(list(ctx.gym.id), body.id, status, { note, eta, at: now(), by: ctx.user.id }));
      setLog(ctx.gym.id, appendLog(logOf(ctx.gym.id), { id: 'ml_' + crypto.randomBytes(6).toString('hex'), at: now(), deviceId: before.id, number: before.number || '', name: before.name, from: before.status, to: status, note, eta, by: ctx.user.id, byName: nameOf(ctx.user) }));
      saveDb();
      audit(req, 'academia.equipamento.situacao', { user: ctx.user, msg: `${ctx.gym.slug}: ${before.number || before.id} ${before.status} -> ${status}` });
      json(res, 200, { ok: true });
    },

    // As cores das etiquetas das máquinas (fundo, número, nome). Só o gerente; sem cores volta à marca.
    'POST /api/academia/etiquetas/cores': async (req, res) => {
      const ctx = guard(req, res);
      if (!ctx || !managerOnly(ctx, res, 'muda as cores das etiquetas')) return;
      const body = await readBody(req);
      const reset = !body || !['bg', 'number', 'text'].some(k => k in body);
      const parsed = parseLabelColors(reset ? null : body);
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      db().gyms = db().gyms.map(g => {
        if (g.id !== ctx.gym.id) return g;
        const { labelColors: _old, ...rest } = g;
        return parsed.value ? { ...rest, labelColors: parsed.value } : rest;
      });
      saveDb();
      audit(req, 'academia.etiquetas.cores', { user: ctx.user, msg: `${ctx.gym.slug}: ${parsed.value ? Object.values(parsed.value).join(' ') : 'cores da marca'}` });
      json(res, 200, { ok: true, labelColors: parsed.value });
    },

    // O histórico de um aparelho: quem mudou a situação, quando, de quê para quê, por quê.
    'GET /api/academia/equipamentos/historico': async (req, res) => {
      const ctx = maintainGuard(req, res);
      if (!ctx) return;
      const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
      json(res, 200, { history: historyOf(logOf(ctx.gym.id), id).slice(0, 100) });
    },

    // Os problemas que os alunos avisaram pelo app: abertos primeiro, depois os 50 últimos resolvidos.
    'GET /api/academia/equipamentos/avisos': async (req, res) => {
      const ctx = maintainGuard(req, res);
      if (!ctx) return;
      const all = reportsOf(ctx.gym.id);
      const resolved = all.filter(r => r.status !== 'open').slice(-50).reverse();
      json(res, 200, { reports: [...openReportsFor(all).reverse(), ...resolved] });
    },

    'POST /api/academia/equipamentos/avisos/resolver': async (req, res) => {
      const ctx = maintainGuard(req, res);
      if (!ctx) return;
      const body = await readBody(req) || {};
      const next = resolveReport(reportsOf(ctx.gym.id), String(body.id || ''), { at: now(), by: ctx.user.id, answer: body.answer });
      if (!next) return json(res, 404, { error: 'aviso não encontrado', code: 'not-found' });
      setReports(ctx.gym.id, next);
      saveDb();
      audit(req, 'academia.equipamento.aviso.resolver', { user: ctx.user, msg: `${ctx.gym.slug}: ${body.id}` });
      json(res, 200, { ok: true });
    },

    // O app lê, sem login, os aparelhos numerados parados (sem o motivo interno). Academia pausada: 404.
    'GET /api/academia/manutencao': async (req, res) => {
      const slug = new URL(req.url, 'http://x').searchParams.get('slug') || '';
      const gym = SLUG.test(slug) ? db().gyms.find(g => g.slug === slug && g.status !== 'paused') : null;
      if (!gym) return json(res, 404, { error: 'academia não encontrada' });
      json(res, 200, { down: publicMaintenance(list(gym.id)), at: now() });
    },

    // O aluno (ou alguém da equipe) avisa um problema num aparelho pelo app. Um aviso aberto por
    // pessoa e aparelho: avisar de novo não empilha.
    'POST /api/academia/aparelho/avisar': async (req, res) => {
      const user = readSession(req);
      if (!user) return json(res, 401, { error: 'not signed in' });
      const gym = gymFor(req);
      if (!gym || gym.status === 'paused') return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      const student = (db().gymStudents?.[gym.id] || []).find(s => s.status !== 'CANCELLED' && lower(s.email) && lower(s.email) === lower(user.email));
      if (!student && !canMaintainGym({ user, gym, isAdmin }) && !(gym.staff || []).some(s => s.userId === user.id)) return json(res, 403, { error: 'só quem treina ou trabalha na academia avisa', code: 'forbidden' });
      const parsed = parseReport(await readBody(req) || {});
      if (!parsed.ok) return json(res, 400, { error: parsed.error, code: parsed.code });
      const { number, text } = parsed.value;
      const reports = reportsOf(gym.id);
      if (openReportsFor(reports).some(r => r.userId === user.id && r.number === number)) return json(res, 200, { ok: true, already: true });
      const device = list(gym.id).find(e => e.number === number) || null;
      const report = {
        id: 'mr_' + crypto.randomBytes(6).toString('hex'), at: now(), number, deviceId: device?.id || '', deviceName: device?.name || '',
        text, userId: user.id, studentId: student?.id || '', studentName: student?.name || nameOf(user), status: 'open'
      };
      setReports(gym.id, appendReport(reports, report));
      saveDb();
      audit(req, 'academia.equipamento.aviso', { user, msg: `${gym.slug}: ${number}` });
      json(res, 200, { ok: true });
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
