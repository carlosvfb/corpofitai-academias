/* O professor da academia no sistema de treinadores do openGym (docs/TRAINERS.md). Função pura.
 *
 * O painel guarda a equipe em db.gyms[].staff ({ role: 'professor' }) e os alunos em db.gymStudents.
 * Os treinadores do openGym moram em org.json (estúdios, funções e permissões por aluno). Esta
 * função diz como org.json deve estar para cada academia: um estúdio com o mesmo id, cada professor
 * como treinador dele, e cada aluno não cancelado que já tem conta ligado a todos os professores,
 * com as permissões de PROFESSOR_SCOPES. org-store.syncManaged aplica isso, mexendo só no que ela
 * mesma criou (source 'corpofit'), e o professor usa as telas de treinador que o app já tem: lista
 * de alunos, os treinos de cada um, rotinas montadas e enviadas, a rotina do aluno editada direto.
 *
 * O professor não vira aluno: nunca entra em db.gymStudents, nas mensalidades nem na catraca. */

export const SOURCE = 'corpofit';

// O que o professor alcança de cada aluno: monta e muda treinos e rotinas, vê a frequência, o peso e
// as medidas. Fotos, notas e nutrição ficam com o aluno.
export const PROFESSOR_SCOPES = Object.freeze({
  metrics: 'view', workouts: 'apply', plans: 'apply', bodyweight: 'view',
  measurements: 'view', photos: 'off', notes: 'off', nutrition: 'off'
});

/**
 * Como org.json deve estar: { gyms: [{ id, name, disabled }], staff: [{ gymId, userId }],
 * members: [{ gymId, userId }] }. Um aluno sem conta ainda (sem primeiro acesso) não entra; um
 * professor que também está na lista de alunos não fica ligado a si mesmo.
 */
export function gymTrainerSnapshot(db, normalizeEmail) {
  const userByEmail = new Map();
  for (const u of db?.users || []) if (u.email && !u.disabled) userByEmail.set(normalizeEmail(u.email), u.id);
  const gyms = [], staff = [], members = [];
  for (const g of db?.gyms || []) {
    const professors = (g.staff || []).filter(s => s.role === 'professor').map(s => s.userId);
    if (!professors.length) continue;
    gyms.push({ id: g.id, name: g.name, disabled: g.status === 'paused' });
    for (const userId of professors) staff.push({ gymId: g.id, userId });
    const pros = new Set(professors);
    const seen = new Set();
    for (const s of db.gymStudents?.[g.id] || []) {
      if (s.status === 'CANCELLED') continue;
      const userId = userByEmail.get(normalizeEmail(s.email || ''));
      if (!userId || pros.has(userId) || seen.has(userId)) continue;
      seen.add(userId);
      members.push({ gymId: g.id, userId });
    }
  }
  return { gyms, staff, members };
}
