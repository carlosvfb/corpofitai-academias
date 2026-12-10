// Logo de cada academia: regras puras do envio, do registro e do endereço público.
// O arquivo fica no Blob em logos/<id da academia>/logo-<id único>.<ext>; o app do aluno e o build
// do APK leem pelo painel, em /api/logo/<id da academia>/<arquivo> (público: a marca não é segredo).

export const MAX_LOGO_BYTES = 1024 * 1024
// Só imagens de pixels: SVG pode levar script e não serve de ícone no Android.
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
export const CONTENT_TYPE_OF: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }

const UNIQUE_RE = /^[a-z0-9]{1,16}$/
const FILE_RE = /^logo-[a-z0-9]{1,16}\.(png|jpg|webp)$/
const folder = (gymId: string) => `logos/${gymId}/`

/** O caminho pedido ao Blob para um envio; null se o tipo não é aceito. */
export function logoPathFor(gymId: string, contentType: string, unique: string): string | null {
  const ext = EXT[contentType]
  return ext && UNIQUE_RE.test(unique) ? `${folder(gymId)}logo-${unique}.${ext}` : null
}

export function isLogoPathFor(gymId: string, pathname: string): boolean {
  return typeof pathname === 'string' && pathname.startsWith(folder(gymId)) && FILE_RE.test(pathname.slice(folder(gymId).length))
}

/** O endereço público, no próprio painel. */
export const logoUrlFor = (origin: string, gymId: string, pathname: string) =>
  `${origin}/api/logo/${gymId}/${pathname.slice(folder(gymId).length)}`

/** O arquivo no Blob a partir do endereço guardado na academia (para apagar o antigo); null se não é nosso. */
export function logoFileOf(gymId: string, url: string): string | null {
  const m = /\/api\/logo\/([^/]+)\/([^/?#]+)$/.exec(String(url || ''))
  if (!m || m[1] !== gymId) return null
  const pathname = folder(gymId) + m[2]
  return isLogoPathFor(gymId, pathname) ? pathname : null
}
