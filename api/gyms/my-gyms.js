/* Academias que um usuário pode abrir no painel web. Admin do servidor vê todas; funcionário vê
 * as academias em que está na equipe, com a função dele. Usado pelo painel (painel/) para decidir
 * para onde mandar quem entra por /login/academias. Só leitura. */

import { PANEL_ROLES } from './access.js';

const PUBLIC_FIELDS = ['id', 'slug', 'name', 'city', 'status', 'logoUrl', 'brand', 'demo'];

const pick = gym => Object.fromEntries(PUBLIC_FIELDS.map(k => [k, gym[k]]));

export function gymsForUser({ user, gyms, isAdmin }) {
  if (!user) return [];
  if (isAdmin(user)) return gyms.map(g => ({ ...pick(g), role: 'admin' }));
  return gyms
    .map(g => ({ gym: g, row: (g.staff || []).find(s => s.userId === user.id) }))
    // O professor trabalha pelo app, não pelo painel.
    .filter(x => x.row && PANEL_ROLES.includes(x.row.role))
    .map(x => ({ ...pick(x.gym), role: x.row.role }));
}

export function myGymsRoutes({ json, readSession, isAdmin, db }) {
  return {
    'GET /api/academia/minhas': async (req, res) => {
      const user = readSession(req);
      if (!user) return json(res, 401, { error: 'not signed in' });
      json(res, 200, {
        user: { id: user.id, name: user.name, admin: isAdmin(user) },
        gyms: gymsForUser({ user, gyms: db().gyms || [], isAdmin })
      });
    }
  };
}
