// Os documentos da academia com a plataforma (o contrato dela com o CorpoFit IA e aditivos), que só
// o super-admin envia e abre. Regras iguais às da API (api/gyms/gym-docs.js): o arquivo fica privado
// no Blob em contratos/<academia>/academia/contrato-<único>.<ext>.

export const MAX_GYM_DOC_BYTES = 20 * 1024 * 1024
export const GYM_DOC_TYPES: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
export const GYM_DOC_CONTENT_TYPE_OF: Record<string, string> = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

export type GymDoc = { id: string; pathname: string; fileName: string; size: number; contentType: string; uploadedAt: number; uploadedBy: string }

const UNIQUE_RE = /^[a-z0-9]{1,16}$/
const FILE_RE = /^contrato-[a-z0-9]{1,16}\.(pdf|jpg|png|webp)$/
const folder = (gymId: string) => `contratos/${gymId}/academia/`

export function gymDocPathFor(gymId: string, contentType: string, unique: string): string | null {
  const ext = GYM_DOC_TYPES[contentType]
  return ext && UNIQUE_RE.test(unique) ? `${folder(gymId)}contrato-${unique}.${ext}` : null
}

export function isGymDocPathFor(gymId: string, pathname: string): boolean {
  return typeof pathname === 'string' && pathname.startsWith(folder(gymId)) && FILE_RE.test(pathname.slice(folder(gymId).length))
}

/** O endereço no painel que abre o arquivo (só o super-admin). */
export const gymDocUrlFor = (gymId: string, pathname: string) => `/api/academia-documento/${gymId}/${pathname.slice(folder(gymId).length)}`

/** O caminho no Blob a partir do nome do arquivo no endereço; null se não é um documento da academia. */
export function gymDocFileOf(gymId: string, file: string): string | null {
  const path = `${folder(gymId)}${file}`
  return FILE_RE.test(file) ? path : null
}
