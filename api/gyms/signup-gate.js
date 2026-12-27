/* Primeiro acesso pelo app de uma academia: só cria conta quem é aluno dela. Função pura.
 * O app da academia manda o endereço dela (`gym`) no cadastro; a conta só é criada se o e-mail
 * for de um aluno não cancelado dessa academia, e se a academia não estiver pausada. */

/** Se este e-mail (já normalizado) pode criar conta pelo app desta academia: um aluno não cancelado,
 *  ou alguém que a academia chamou para a equipe e ainda não tinha conta (gym.staffInvites). */
export function gymSignupAllowed(db, gymSlug, email, normalizeEmail) {
  if (!email) return false;
  const gym = (db?.gyms || []).find(g => g.slug === gymSlug);
  if (!gym || gym.status === 'paused') return false;
  if ((gym.staffInvites || []).some(i => normalizeEmail(i.email || '') === email)) return true;
  return (db.gymStudents?.[gym.id] || []).some(s => s.status !== 'CANCELLED' && normalizeEmail(s.email || '') === email);
}

/**
 * Primeiro acesso pelo painel (/login/academias): só cria conta quem uma academia não pausada
 * convidou para a equipe com uma função de painel (gerente, recepção ou manutenção) e ainda não tinha conta.
 * O professor faz o primeiro acesso pelo app da academia.
 */
export function panelSignupAllowed(db, email, normalizeEmail, panelRoles = ['manager', 'reception', 'maintenance']) {
  if (!email) return false;
  return (db?.gyms || []).some(g => g.status !== 'paused'
    && (g.staffInvites || []).some(i => panelRoles.includes(i.role) && normalizeEmail(i.email || '') === email));
}

/** As academias com os convites de equipe deste e-mail virados em funções da conta nova. */
export function claimStaffInvites(gyms, user, normalizeEmail) {
  const email = normalizeEmail(user?.email || '');
  if (!email) return gyms;
  return (gyms || []).map(g => {
    const mine = (g.staffInvites || []).filter(i => normalizeEmail(i.email || '') === email);
    if (!mine.length) return g;
    const role = mine[mine.length - 1].role;
    const staff = [...(g.staff || []).filter(s => s.userId !== user.id), { userId: user.id, role }];
    return { ...g, staff, staffInvites: (g.staffInvites || []).filter(i => normalizeEmail(i.email || '') !== email) };
  });
}

/**
 * A conta cujo e-mail é o deste aluno, para o gerente da academia gerar uma nova senha:
 * { ok: true, user } ou { ok: false, status, code, error }. Nunca a conta de um admin do servidor
 * nem a de alguém da equipe de uma academia: um gerente não toma o acesso de outro membro da equipe.
 */
export function studentResetTarget({ db, gym, studentId, normalizeEmail, isAdmin }) {
  const student = (db.gymStudents?.[gym.id] || []).find(s => s.id === studentId);
  if (!student) return { ok: false, status: 404, code: 'not-found', error: 'Aluno não encontrado.' };
  const email = normalizeEmail(student.email || '');
  const user = email ? (db.users || []).find(u => u.email === email) : null;
  if (!user) return { ok: false, status: 404, code: 'no-account', error: 'Este aluno ainda não fez o primeiro acesso no app.' };
  const staff = (db.gyms || []).some(g => (g.staff || []).some(s => s.userId === user.id));
  if (isAdmin(user) || staff) return { ok: false, status: 403, code: 'staff-account', error: 'Esta conta é de alguém da equipe. A senha dela não é trocada por aqui.' };
  return { ok: true, user, student };
}
