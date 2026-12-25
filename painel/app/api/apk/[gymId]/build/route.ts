// "Gerar APK" de uma academia (só o super-admin): marca "gerando" na API e pede o build ao GitHub
// Actions. O workflow avisa o painel quando termina (app/api/apk/ci/done).
import { NextResponse, type NextRequest } from 'next/server'
import { isSameOrigin } from '@/lib/bff.ts'
import { isGymId } from '@/lib/apk.ts'
import { buildVersion } from '@/lib/apk-build.ts'
import { adminSession, blobConfigured, findAdminGym } from '@/lib/apk-server.ts'
import { apiFetch } from '@/lib/session.ts'
import { buildConfigured, dispatchBuild } from '@/lib/build-server.ts'

type Ctx = { params: Promise<{ gymId: string }> }
const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

export async function POST(req: NextRequest, ctx: Ctx) {
  const { gymId } = await ctx.params
  if (!isGymId(gymId)) return fail(404, 'Academia não encontrada.')
  if (!isSameOrigin(req.headers, req.headers.get('host'))) return fail(403, 'Pedido de outra origem recusado.')
  const session = await adminSession()
  if (!session) return fail(403, 'Só o administrador gera APKs.')
  if (!blobConfigured()) return fail(503, 'O armazenamento de arquivos (Vercel Blob) não está ligado a este projeto.')
  if (!buildConfigured()) return fail(503, 'O build automático não está configurado: faltam GITHUB_DISPATCH_TOKEN ou GYM_BUILD_TOKEN no projeto do painel.')
  const gym = await findAdminGym(session, gymId)
  if (!gym) return fail(404, 'Academia não encontrada.')

  const version = buildVersion(new Date())
  const mark = await apiFetch('/api/admin/academias/apk-build', { method: 'POST', session, body: JSON.stringify({ id: gymId, version }) })
  const marked = await mark.json().catch(() => ({})) as { error?: string }
  if (!mark.ok) return fail(mark.status, marked.error || 'A API recusou o início do build.')

  const sent = await dispatchBuild({ slug: gym.slug, gymId, version })
  if (!sent.ok) {
    await apiFetch('/api/admin/academias/apk-build', { method: 'POST', session, body: JSON.stringify({ id: gymId, failed: { error: sent.error } }) })
    return fail(502, sent.error)
  }
  return NextResponse.json({ ok: true, version })
}
