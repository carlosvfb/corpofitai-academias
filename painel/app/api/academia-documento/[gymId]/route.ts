// Os documentos de uma academia com a plataforma, só para o super-admin:
//   POST   registra o arquivo que o navegador acabou de enviar ao Blob
//   DELETE tira um documento ({ id }) e apaga o arquivo
// Abrir um arquivo fica em [file]/route.ts.
import { NextResponse, type NextRequest } from 'next/server'
import { del, head } from '@vercel/blob'
import { isSameOrigin } from '@/lib/bff.ts'
import { isGymId } from '@/lib/apk.ts'
import { adminSession, blobConfigured, findAdminGym } from '@/lib/apk-server.ts'
import { apiFetch } from '@/lib/session.ts'
import { GYM_DOC_TYPES, MAX_GYM_DOC_BYTES, isGymDocPathFor, type GymDoc } from '@/lib/gym-docs.ts'

type Ctx = { params: Promise<{ gymId: string }> }
type Out = { error?: string; removed?: GymDoc; dropped?: GymDoc[] }
const fail = (status: number, error: string) => NextResponse.json({ error }, { status })
const drop = async (pathname: string) => { try { await del(pathname) } catch (e) { console.error('documento da academia: could not delete', pathname, (e as Error).message) } }

async function guard(req: NextRequest, ctx: Ctx) {
  const { gymId } = await ctx.params
  if (!isGymId(gymId)) return { error: fail(404, 'Academia não encontrada.') }
  if (!isSameOrigin(req.headers, req.headers.get('host'))) return { error: fail(403, 'Pedido de outra origem recusado.') }
  const session = await adminSession()
  if (!session) return { error: fail(403, 'Só o administrador mexe nos contratos das academias.') }
  if (!blobConfigured()) return { error: fail(503, 'O armazenamento de arquivos (Vercel Blob) não está ligado a este projeto.') }
  const gym = await findAdminGym(session, gymId)
  if (!gym) return { error: fail(404, 'Academia não encontrada.') }
  return { session, gym }
}

const save = (session: string, body: unknown) =>
  apiFetch('/api/admin/academias/documentos', { method: 'POST', session, body: JSON.stringify(body) })

export async function POST(req: NextRequest, ctx: Ctx) {
  const g = await guard(req, ctx)
  if ('error' in g) return g.error
  const body = await req.json().catch(() => null) as { pathname?: unknown; fileName?: unknown } | null
  const pathname = typeof body?.pathname === 'string' ? body.pathname : ''
  if (!isGymDocPathFor(g.gym.id, pathname)) return fail(400, 'O arquivo precisa estar na pasta desta academia.')
  // Tipo e tamanho conferidos no que de fato ficou guardado, não no que o navegador disse.
  const stored = await head(pathname).catch(() => null)
  if (!stored) return fail(400, 'O arquivo não chegou ao armazenamento. Envie de novo.')
  if (stored.size > MAX_GYM_DOC_BYTES || !GYM_DOC_TYPES[stored.contentType]) {
    await drop(pathname)
    return fail(400, 'Envie um PDF ou uma foto (JPEG, PNG ou WebP) de até 20 MB.')
  }
  const res = await save(g.session, { id: g.gym.id, add: { pathname, size: stored.size, contentType: stored.contentType, fileName: body?.fileName } })
  const out = await res.json().catch(() => ({})) as Out
  if (!res.ok) { await drop(pathname); return fail(res.status, out.error || 'Não foi possível registrar o documento.') }
  for (const old of out.dropped || []) await drop(old.pathname)
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const g = await guard(req, ctx)
  if ('error' in g) return g.error
  const body = await req.json().catch(() => null) as { id?: unknown } | null
  if (typeof body?.id !== 'string') return fail(400, 'Diga qual documento tirar.')
  const res = await save(g.session, { id: g.gym.id, remove: body.id })
  const out = await res.json().catch(() => ({})) as Out
  if (!res.ok) return fail(res.status, out.error || 'Não foi possível tirar o documento.')
  if (out.removed && isGymDocPathFor(g.gym.id, out.removed.pathname)) await drop(out.removed.pathname)
  return NextResponse.json({ ok: true })
}
