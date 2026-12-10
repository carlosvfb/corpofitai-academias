// O APK de uma academia, só para o super-admin:
//   GET    baixa o arquivo (vem do Blob privado em fluxo: o limite de 4,5 MB não vale para resposta em fluxo)
//   POST   registra na API o arquivo que o navegador acabou de enviar ao Blob (e apaga o substituído)
//   DELETE apaga o registro e o arquivo
import { NextResponse, type NextRequest } from 'next/server'
import { del, get, head } from '@vercel/blob'
import { isSameOrigin } from '@/lib/bff.ts'
import { contentDisposition, downloadName, isApkPathFor, isGymId } from '@/lib/apk.ts'
import { adminSession, blobConfigured, findAdminGym, saveApkRecord } from '@/lib/apk-server.ts'

type Ctx = { params: Promise<{ gymId: string }> }
const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

// Apagar o arquivo antigo é limpeza: se falhar, o novo registro continua valendo.
async function dropBlob(pathname: string | undefined) {
  if (!pathname) return
  try { await del(pathname) } catch (e) { console.error('apk: could not delete', pathname, (e as Error).message) }
}

async function guard(req: NextRequest, ctx: Ctx, { write }: { write: boolean }) {
  const { gymId } = await ctx.params
  if (!isGymId(gymId)) return { error: fail(404, 'Academia não encontrada.') }
  if (write && !isSameOrigin(req.headers, req.headers.get('host'))) return { error: fail(403, 'Pedido de outra origem recusado.') }
  const session = await adminSession()
  if (!session) return { error: fail(403, 'Só o administrador acessa os APKs.') }
  if (!blobConfigured()) return { error: fail(503, 'O armazenamento de arquivos (Vercel Blob) não está ligado a este projeto.') }
  const gym = await findAdminGym(session, gymId)
  if (!gym) return { error: fail(404, 'Academia não encontrada.') }
  return { session, gym }
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const g = await guard(req, ctx, { write: false })
  if ('error' in g) return g.error
  const apk = g.gym.apk
  if (!apk || !isApkPathFor(g.gym.id, apk.pathname)) return fail(404, 'Esta academia ainda não tem APK.')
  const blob = await get(apk.pathname, { access: 'private', useCache: false }).catch(() => null)
  if (!blob || blob.statusCode !== 200) return fail(404, 'O arquivo do APK não está mais no armazenamento. Envie de novo.')
  return new Response(blob.stream, {
    headers: {
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Length': String(blob.blob.size),
      'Content-Disposition': contentDisposition(downloadName(g.gym, apk)),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  })
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const g = await guard(req, ctx, { write: true })
  if ('error' in g) return g.error
  const body = await req.json().catch(() => null) as { pathname?: unknown; version?: unknown; filename?: unknown } | null
  const pathname = typeof body?.pathname === 'string' ? body.pathname : ''
  if (!isApkPathFor(g.gym.id, pathname)) return fail(400, 'O arquivo precisa estar na pasta desta academia.')
  // O tamanho vem do próprio Blob, não do navegador: o registro diz o que de fato está guardado.
  const stored = await head(pathname).catch(() => null)
  if (!stored) return fail(400, 'O arquivo não chegou ao armazenamento. Envie de novo.')
  const saved = await saveApkRecord(g.session, g.gym.id, {
    pathname,
    size: stored.size,
    version: typeof body?.version === 'string' ? body.version.trim() : '',
    filename: typeof body?.filename === 'string' ? body.filename : ''
  })
  if (!saved.ok) {
    await dropBlob(pathname)  // não fica arquivo órfão de um registro recusado
    return fail(saved.status, saved.error)
  }
  if (saved.previous?.pathname !== pathname) await dropBlob(saved.previous?.pathname)
  return NextResponse.json({ ok: true, apk: saved.gym.apk })
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const g = await guard(req, ctx, { write: true })
  if ('error' in g) return g.error
  const saved = await saveApkRecord(g.session, g.gym.id, null)
  if (!saved.ok) return fail(saved.status, saved.error)
  await dropBlob(saved.previous?.pathname)
  return NextResponse.json({ ok: true })
}
