/* Quem pode colocar ou tirar gente da equipe de uma academia. Admins do servidor podem tudo.
 * O gerente da academia adiciona e remove a recepção, os professores e a manutenção, e não mexe em outros
 * gerentes. A recepção não gerencia equipe. Funções puras, sem I/O. */

export function normalizeEmail(text) {
  return String(text || '').trim().toLowerCase();
}

export function findUserByEmail(users, email) {
  const e = normalizeEmail(email);
  if (!e) return null;
  return users.find(u => u.email && normalizeEmail(u.email) === e) || null;
}

// `action` é 'add' ou 'remove'; `targetRole` é o papel que a pessoa tem (ou terá) na academia.
export function canChangeStaff({ actor, gym, isAdmin, action, targetRole }) {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  const mine = (gym.staff || []).find(s => s.userId === actor.id);
  if (!mine || mine.role !== 'manager') return false;
  return targetRole === 'reception' || targetRole === 'professor' || targetRole === 'maintenance';
}
