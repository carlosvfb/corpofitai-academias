// Onde cada função da equipe faz o primeiro acesso: gerente, recepção e manutenção no painel,
// professor no app.

const PANEL_ROLES = ['manager', 'reception', 'maintenance']

export const firstAccessInPanel = (role: string) => PANEL_ROLES.includes(role)

/** O aviso para o gerente depois de convidar alguém que ainda não tem conta. */
export function inviteHowTo(role: string, email: string, roleLabel: string, origin: string): string {
  return firstAccessInPanel(role)
    ? `Convite feito. Peça para ${email} abrir ${origin}/login/academias, tocar em "Primeiro acesso" e criar a senha com esse e-mail: já entra como ${roleLabel}.`
    : `Convite feito. Peça para ${email} instalar o app da academia, tocar em "Primeiro acesso" e usar esse e-mail: já entra como ${roleLabel}.`
}

/** A linha de um convite ainda não usado. */
export const pendingInviteLine = (role: string) => `Convite: ainda não fez o primeiro acesso ${firstAccessInPanel(role) ? 'no painel' : 'no app'}`
