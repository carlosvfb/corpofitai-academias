/* Exportar e apagar tudo de uma academia: o que o Acordo de Tratamento de Dados promete no fim do
 * contrato (docs/legal/ACORDO_TRATAMENTO_DADOS.md, Cláusula 9). Funções puras sobre o db; o
 * servidor (server.js) junta os treinos das contas e apaga as contas e os arquivos.
 *
 * Onde ficam os dados de uma academia:
 *   db.gyms[]                      o cadastro (marca, equipe, convites, contrato e histórico, kit, APK)
 *   db.gymStudents[gymId]          alunos
 *   db.gymPayments[gymId]          mensalidades
 *   db.gymEntries[gymId]           entradas na catraca
 *   db.gymPlans[gymId]             planos
 *   db.gymEquipment[gymId]         aparelhos
 *   db.gymContractEvents[gymId]    histórico do contrato (auditoria)
 *   db.gymContractAccepts[gymId]   aceites do contrato
 *   db.gymConsents[gymId]          consentimentos (dados de saúde)
 *   db.gymSubscriptions[gymId]     assinaturas do Mercado Pago (débito automático)
 *   db.gymMp[gymId]                a conexão com o Mercado Pago (tokens selados: nunca exportados)
 *   contas dos alunos (db.users + o estado de cada uma), quando a conta é só desta academia
 *   Vercel Blob: logo e APK (o painel apaga, pelo caminho guardado no cadastro) */

export const GYM_KEYS = ['gymStudents', 'gymPayments', 'gymEntries', 'gymPlans', 'gymEquipment', 'gymContractAccepts', 'gymConsents', 'gymSubscriptions', 'gymSignedContracts', 'gymContractEvents', 'gymEquipmentLog', 'gymEquipmentReports'];
// Chaves por academia que não são listas: apagadas junto, exportadas só no resumo.
export const GYM_OBJECT_KEYS = ['gymMp'];

/** Assinaturas que ainda cobram o aluno: precisam ser canceladas antes de apagar a academia. */
export const liveSubscriptions = (db, gymId) => (db?.gymSubscriptions?.[gymId] || []).filter(s => s.status === 'authorized' || s.status === 'paused' || s.status === 'pending');
// Para apagar, a academia precisa estar pausada antes: ninguém apaga uma academia em uso por engano.
export const ERASE_NEEDS_PAUSE = true;

const lower = v => (typeof v === 'string' ? v.trim().toLowerCase() : '');

/** Os registros da academia no db, como estão (cópia rasa por chave). */
export function gymRecords(db, gymId) {
  const out = {};
  for (const k of GYM_KEYS) out[k] = Array.isArray(db?.[k]?.[gymId]) ? db[k][gymId] : [];
  return out;
}

/**
 * As contas de app dos alunos desta academia que podem ir junto: e-mail de aluno dela, e não é
 * aluno de outra academia, nem equipe de alguma academia, nem admin do servidor.
 */
export function studentAccountsOnlyHere(db, gym, { isAdmin = () => false } = {}) {
  const here = new Set((db?.gymStudents?.[gym.id] || []).map(s => lower(s.email)).filter(Boolean));
  const elsewhere = new Set();
  for (const [gid, list] of Object.entries(db?.gymStudents || {})) {
    if (gid === gym.id) continue;
    for (const s of list || []) if (s.status !== 'CANCELLED' && lower(s.email)) elsewhere.add(lower(s.email));
  }
  const staff = new Set((db?.gyms || []).flatMap(g => (g.staff || []).map(s => s.userId)));
  return (db?.users || []).filter(u => here.has(lower(u.email)) && !elsewhere.has(lower(u.email)) && !staff.has(u.id) && !isAdmin(u));
}

/** O arquivo de exportação (sem segredos de conta: nunca senha, passkey ou sessão). */
export function exportGym(db, gym, { at, accounts = [], stateOf = () => null }) {
  const users = new Map((db?.users || []).map(u => [u.id, u]));
  const person = id => { const u = users.get(id); return u ? { id: u.id, name: u.name || '', email: u.email || '' } : { id, name: '', email: '' }; };
  return {
    format: 'corpofitai-academia-export',
    version: 1,
    exportedAt: new Date(at).toISOString(),
    gym: { ...gym, staff: (gym.staff || []).map(s => ({ ...s, ...person(s.userId) })) },
    ...gymRecords(db, gym.id),
    mercadoPago: db?.gymMp?.[gym.id] ? { sellerId: db.gymMp[gym.id].userId || '', connectedAt: db.gymMp[gym.id].connectedAt || 0 } : null,
    studentAccounts: accounts.map(u => ({ id: u.id, name: u.name || '', email: u.email || '', created: u.created || null, state: stateOf(u.id) }))
  };
}

/** O db sem a academia: o cadastro e todas as chaves dela. Não muda o db recebido. */
export function withoutGym(db, gymId) {
  const next = { ...db, gyms: (db.gyms || []).filter(g => g.id !== gymId) };
  for (const k of [...GYM_KEYS, ...GYM_OBJECT_KEYS]) {
    if (!db[k] || !(gymId in db[k])) continue;
    const { [gymId]: _gone, ...rest } = db[k];
    next[k] = rest;
  }
  return next;
}

/** As pastas do Vercel Blob da academia (logo e APKs), que o painel apaga por inteiro. */
export const blobPrefixesOf = gymId => [`logos/${gymId}/`, `apks/${gymId}/`, `contratos/${gymId}/`];

/** O texto que o super-admin digita para confirmar: o endereço (slug) da academia. */
export const eraseConfirmed = (gym, typed) => typeof typed === 'string' && typed.trim() === gym.slug;
