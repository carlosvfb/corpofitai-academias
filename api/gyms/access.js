/* Quem pode mexer na área de uma academia. Admins do servidor podem tudo; a equipe da academia
 * (gerente e recepção) só mexe na própria academia. O professor não entra no painel: ele monta os
 * treinos dos alunos pelo app (gyms/trainers-bridge.js). A manutenção entra no painel só para os
 * aparelhos (canMaintainGym): não vê alunos, pagamentos nem contratos. Função pura, sem I/O. */

export const ROLES = ['manager', 'reception', 'professor', 'maintenance'];
/** As funções que abrem o painel da academia. */
export const PANEL_ROLES = ['manager', 'reception', 'maintenance'];
const WRITE = new Set(['manager', 'reception']);
const MAINTAIN = new Set(['manager', 'reception', 'maintenance']);

export function staffRole(gym, userId) {
  const row = (gym?.staff || []).find(s => s.userId === userId);
  return row ? row.role : null;
}

// `user` vem de readSession; `isAdmin` é o mesmo teste do servidor.
export function canManageGym({ user, gym, isAdmin }) {
  if (!user || !gym) return false;
  if (isAdmin(user)) return true;
  return WRITE.has(staffRole(gym, user.id));
}

/** Ver os aparelhos e mudar a situação deles: gerente, recepção e manutenção. */
export function canMaintainGym({ user, gym, isAdmin }) {
  if (!user || !gym) return false;
  if (isAdmin(user)) return true;
  return MAINTAIN.has(staffRole(gym, user.id));
}

export function addStaff(gym, userId, role) {
  if (!ROLES.includes(role)) { const err = new Error('função inválida'); err.code = 'role'; throw err; }
  const rest = (gym.staff || []).filter(s => s.userId !== userId);
  return { ...gym, staff: [...rest, { userId, role }] };
}

export function removeStaff(gym, userId) {
  return { ...gym, staff: (gym.staff || []).filter(s => s.userId !== userId) };
}
