// Contrato assinado em papel (foto ou PDF), enviado pela equipe da academia. Regras puras do
// caminho no Blob, iguais às da API (api/gyms/signed-contracts.js): contratos/<academia>/<aluno>-<único>.<ext>.
// O arquivo é privado: só a equipe da academia abre, pelo painel.

export const MAX_SIGNED_BYTES = 10 * 1024 * 1024
export const SIGNED_TYPES: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
export const SIGNED_CONTENT_TYPE_OF: Record<string, string> = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

const folder = (gymId: string) => `contratos/${gymId}/`
const FILE_RE = /^([A-Za-z0-9_]{1,40})-[a-z0-9]{1,16}\.(pdf|jpg|png|webp)$/

/** O caminho de um envio; null se o tipo não é aceito ou o aluno tem um id estranho. */
export function signedPathFor(gymId: string, studentId: string, contentType: string, unique: string): string | null {
  const ext = SIGNED_TYPES[contentType]
  const path = ext ? `${folder(gymId)}${studentId}-${unique}.${ext}` : ''
  return path && isSignedPathFor(gymId, path) ? path : null
}

export function isSignedPathFor(gymId: string, pathname: string): boolean {
  return typeof pathname === 'string' && pathname.startsWith(folder(gymId)) && FILE_RE.test(pathname.slice(folder(gymId).length))
}

/** O endereço no painel para abrir o arquivo (só a equipe). */
export const signedUrlFor = (gymId: string, pathname: string) => `/api/contrato-assinado/${gymId}/${pathname.slice(folder(gymId).length)}`
