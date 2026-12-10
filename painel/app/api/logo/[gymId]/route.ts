// O logo de uma academia, só para o super-admin:
//   POST   registra na academia o logo que o navegador acabou de enviar ao Blob (e apaga o anterior)
//   DELETE tira o logo da academia e apaga o arquivo
// A leitura pública fica em [file]/route.ts.
import { NextResponse, type NextRequest } from 'next/server'
import { del, head } from '@vercel/blob'
import { isSameOrigin } from '@/lib/bff.ts'
import { isGymId } from '@/lib/apk.ts'
import { LOGO_TYPES, MAX_LOGO_BYTES, isLogoPathFor, logoFileOf, logoUrlFor } from '@/lib/logo.ts'
import { adminSession, blobConfigured, findAdminGym, updateGym } from '@/lib/apk-server.ts'

type Ctx = { params: Promise<{ gymId: string }> }
const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

async function dropBlob(pathname: string | null) {
  if (!pathname) return
  try { await del(pathname) } catch (e) { console.error('logo: could not delete', pathname, (e as Error).message) }
}

async function guard(req: NextRequest, ctx: Ctx) {
  const { gymId } = await ctx.params
  if (!isGymId(gymId)) return { error: fail(404, 'Academia não encontrada.') }
  if (!isSameOrigin(req.headers, req.headers.get('host'))) return { error: fail(403, 'Pedido de outra origem recusado.') }
  const session = await adminSession()
  if (!session) return { error: fail(403, 'Só o administrador muda o logo.') }
  if (!blobConfigured()) return { error: fail(503, 'O armazenamento de arquivos (Vercel Blob) não está ligado a este projeto.') }
  const gym = await findAdminGym(session, gymId)
  if (!gym) return { error: fail(404, 'Academia não encontrada.') }
  return { session, gym }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const g = await guard(req, ctx)
  if ('error' in g) return g.error
  const body = await req.json().catch(() => null) as { pathname?: unknown } | null
  const pathname = typeof body?.pathname === 'string' ? body.pathname : ''
  if (!isLogoPathFor(g.gym.id, pathname)) return fail(400, 'O logo precisa estar na pasta desta academia.')
  // Tipo e tamanho conferidos no que de fato ficou guardado, não no que o navegador disse.
  const stored = await head(pathname).catch(() => null)
  if (!stored) return fail(400, 'O logo não chegou ao armazenamento. Envie de novo.')
  if (stored.size > MAX_LOGO_BYTES || !LOGO_TYPES.includes(stored.contentType)) {
    await dropBlob(pathname)
    return fail(400, 'O logo precisa ser PNG, JPEG ou WebP de até 1 MB.')
  }
  const previous = logoFileOf(g.gym.id, g.gym.logoUrl || '')
  const saved = await updateGym(g.session, g.gym.id, { logoUrl: logoUrlFor(req.nextUrl.origin, g.gym.id, pathname) })
  if (!saved.ok) {
    await dropBlob(pathname)
    return fail(saved.status, saved.error)
  }
  if (previous !== pathname) await dropBlob(previous)
  return NextResponse.json({ ok: true, logoUrl: saved.gym.logoUrl })
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const g = await guard(req, ctx)
  if ('error' in g) return g.error
  const previous = logoFileOf(g.gym.id, g.gym.logoUrl || '')
  const saved = await updateGym(g.session, g.gym.id, { logoUrl: '' })
  if (!saved.ok) return fail(saved.status, saved.error)
  await dropBlob(previous)
  return NextResponse.json({ ok: true })
}
