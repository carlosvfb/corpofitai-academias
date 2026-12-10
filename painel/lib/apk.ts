// APK de cada academia: regras puras que o envio, o download e a tela do super-admin usam.
// O caminho no Blob segue a mesma regra de api/gyms/apk.js: apks/<id da academia>/<nome>.apk.

export const MAX_APK_BYTES = 300 * 1024 * 1024
export const APK_CONTENT_TYPES = ['application/vnd.android.package-archive', 'application/octet-stream']

export type ApkRecord = { pathname: string; filename: string; size: number; version: string; uploadedAt: number; uploadedBy?: string }

const GYM_ID_RE = /^g_[A-Za-z0-9_-]{1,40}$/
const BASENAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,150}\.apk$/

export const isGymId = (v: unknown): v is string => typeof v === 'string' && GYM_ID_RE.test(v)

const folder = (gymId: string) => `apks/${gymId}/`

/** O caminho pedido ao Blob: só letras, números, ponto e hífen, sempre terminando em .apk. */
export function uploadPathFor(gymId: string, filename: string): string {
  const stem = String(filename || '')
    .replace(/\.apk$/i, '')
    .replace(/[^A-Za-z0-9.]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 80)
  return `${folder(gymId)}${stem || 'app'}.apk`
}

/** Um caminho guardado só vale na pasta da própria academia. */
export function isApkPathFor(gymId: string, pathname: string): boolean {
  return typeof pathname === 'string' && pathname.startsWith(folder(gymId)) && BASENAME_RE.test(pathname.slice(folder(gymId).length))
}

/** O que o navegador manda junto do pedido de envio: só o id da academia. */
export function parseClientPayload(raw: string | null): { gymId: string } | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as unknown
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null
    const gymId = (v as { gymId?: unknown }).gymId
    return isGymId(gymId) ? { gymId } : null
  } catch { return null }
}

export function downloadName(gym: { slug?: string }, apk: { version?: string }): string {
  const base = gym.slug || 'academia'
  return apk.version ? `${base}-${apk.version}.apk` : `${base}.apk`
}

/** Content-Disposition de download, com um nome ASCII seguro e a forma UTF-8 (RFC 6266). */
export function contentDisposition(name: string): string {
  const ascii = name.replace(/[^A-Za-z0-9._-]/g, '_')
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name.replace(/[\r\n"]/g, ''))}`
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1).replace('.', ',')} KB`
  return `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}
