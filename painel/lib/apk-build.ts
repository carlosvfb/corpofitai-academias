// O botão "Gerar APK": regras puras que o painel e a tela do super-admin usam. O build roda no GitHub
// Actions (.github/workflows/gym-apk.yml); a API guarda o estado em gym.apkBuild (api/gyms/apk-build.js).

export type ApkBuild = { status: 'building' | 'failed'; startedAt: number; version: string; error?: string; logUrl?: string; endedAt?: number }

// O mesmo prazo da API: depois disso um build que nunca avisou não segura mais o botão.
export const STUCK_MS = 45 * 60_000
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/

export const isSlug = (v: unknown): v is string => typeof v === 'string' && SLUG_RE.test(v)

/** A versão de cada build: data e hora (UTC), sempre maior que a anterior, ex.: 2026.12.25.1430. */
export function buildVersion(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getUTCFullYear()}.${p(date.getUTCMonth() + 1)}.${p(date.getUTCDate())}.${p(date.getUTCHours())}${p(date.getUTCMinutes())}`
}

/** Está gerando agora? Um "gerando" velho demais conta como travado, não como gerando. */
export const isBuilding = (b: ApkBuild | null | undefined, now: number) => !!b && b.status === 'building' && now - b.startedAt < STUCK_MS

/** A linha de estado ao lado do APK. null quando não há nada a dizer. */
export function buildLine(b: ApkBuild | null | undefined, now: number): { tone: 'busy' | 'bad'; text: string } | null {
  if (!b) return null
  if (isBuilding(b, now)) {
    const min = Math.max(0, Math.floor((now - b.startedAt) / 60_000))
    return { tone: 'busy', text: `Gerando a versão ${b.version}… ${min < 1 ? 'começou agora' : `há ${min} min`} (leva uns 5 minutos)` }
  }
  if (b.status === 'building') return { tone: 'bad', text: 'O build parou de responder. Tente gerar de novo.' }
  return { tone: 'bad', text: `O último build falhou: ${b.error || 'erro desconhecido'}` }
}

type CiDone = { gymId: string; pathname: string; version: string; sha256: string }
type CiFailed = { gymId: string; failed: { error: string; logUrl: string } }

/** O que o workflow manda ao terminar. Recusa qualquer coisa fora do formato. */
export function parseCiResult(v: unknown): CiDone | CiFailed | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const gymId = typeof o.gymId === 'string' && /^g_[A-Za-z0-9_-]{1,40}$/.test(o.gymId) ? o.gymId : ''
  if (!gymId) return null
  if (o.failed) {
    const f = (typeof o.failed === 'object' && o.failed ? o.failed : {}) as Record<string, unknown>
    return { gymId, failed: { error: typeof f.error === 'string' ? f.error.slice(0, 200) : '', logUrl: typeof f.logUrl === 'string' ? f.logUrl : '' } }
  }
  const pathname = typeof o.pathname === 'string' ? o.pathname : ''
  const version = typeof o.version === 'string' && /^[0-9A-Za-z.+_-]{1,32}$/.test(o.version) ? o.version : ''
  const sha256 = typeof o.sha256 === 'string' && /^[0-9a-f]{64}$/.test(o.sha256) ? o.sha256 : ''
  return pathname && version && sha256 ? { gymId, pathname, version, sha256 } : null
}
