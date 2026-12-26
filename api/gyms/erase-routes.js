/* Exportar e apagar uma academia inteira, só o super-admin (gyms/gym-erase.js).
 *   GET  /api/admin/academias/exportar?id=  baixa tudo num arquivo JSON (em fluxo: pode ser grande)
 *   POST /api/admin/academias/excluir       { id, confirm: <slug>, removeAccounts }  apaga tudo
 * Para apagar, a academia precisa estar pausada e o slug digitado. Os arquivos do Blob (logo e
 * APKs) o painel apaga depois, pelas pastas que a resposta devolve. */
import { exportGym, studentAccountsOnlyHere, withoutGym, GYM_KEYS, blobPrefixesOf, eraseConfirmed, liveSubscriptions } from './gym-erase.js';
import { findGym } from './registry.js';

export function eraseRoutes({ json, readBody, requireAdmin, isAdmin, audit, db, saveDb, readState, removeAccount, now = Date.now }) {
  return {
    'GET /api/admin/academias/exportar': async (req, res) => {
      const user = requireAdmin(req, res);
      if (!user) return;
      const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
      const gym = findGym(db().gyms, id);
      if (!gym) return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      const accounts = studentAccountsOnlyHere(db(), gym, { isAdmin });
      const all = exportGym(db(), gym, { at: now(), accounts: [] });
      // Em fluxo: o cabeçalho e os registros de uma vez, depois uma conta por vez (o treino de cada
      // aluno pode ter megabytes, e uma resposta inteira na memória passaria do limite da Vercel).
      const head = JSON.stringify({ ...all, studentAccounts: undefined });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="academia-${gym.slug}-${new Date(now()).toISOString().slice(0, 10)}.json"`,
        'Cache-Control': 'no-store'
      });
      res.write(head.slice(0, -1) + ',"studentAccounts":[');
      accounts.forEach((u, i) => {
        let state = null;
        try { state = readState(u.id) || null; } catch { state = null; }
        res.write((i ? ',' : '') + JSON.stringify({ id: u.id, name: u.name || '', email: u.email || '', created: u.created || null, state }));
      });
      res.end(']}');
      audit(req, 'admin.academia.exportar', { user, msg: `${gym.slug}: ${accounts.length} contas` });
    },

    'POST /api/admin/academias/excluir': async (req, res) => {
      const user = requireAdmin(req, res);
      if (!user) return;
      const body = await readBody(req) || {};
      const gym = findGym(db().gyms, typeof body.id === 'string' ? body.id : '');
      if (!gym) return json(res, 404, { error: 'academia não encontrada', code: 'not-found' });
      if (gym.status !== 'paused') return json(res, 409, { error: 'pause a academia antes de apagar', code: 'not-paused' });
      // Débito automático ainda ligado continuaria cobrando o aluno na conta da academia.
      const live = liveSubscriptions(db(), gym.id);
      if (live.length) return json(res, 409, { error: `cancele antes os ${live.length} débitos automáticos ativos (Alunos, Mercado Pago)`, code: 'live-subscriptions', count: live.length });
      if (!eraseConfirmed(gym, body.confirm)) return json(res, 400, { error: `digite ${gym.slug} para confirmar`, code: 'confirm' });
      const accounts = body.removeAccounts === true ? studentAccountsOnlyHere(db(), gym, { isAdmin }) : [];
      for (const u of accounts) removeAccount(u);
      const next = withoutGym(db(), gym.id);
      db().gyms = next.gyms;
      for (const k of GYM_KEYS) if (k in next) db()[k] = next[k];
      saveDb();
      audit(req, 'admin.academia.excluir', { user, msg: `${gym.slug} (${gym.id}): academia apagada, ${accounts.length} contas de aluno apagadas` });
      json(res, 200, { ok: true, removedAccounts: accounts.length, blobPrefixes: blobPrefixesOf(gym.id) });
    }
  };
}
