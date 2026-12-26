// Registra no aluno o contrato assinado que o navegador acabou de enviar ao Blob. O tipo e o tamanho
// são conferidos no que ficou guardado; a API confere o aluno e a pasta.
import { NextResponse, type NextRequest } from 'next/server'
import { del, head } from '@vercel/blob'
import { isSameOrigin } from '@/lib/bff.ts'
import { isGymId } from '@/lib/apk.ts'
import { blobConfigured } from '@/lib/apk-server.ts'
import { apiFetch } from '@/lib/session.ts'
import { staffGym } from '@/lib/staff-server.ts'
import { MAX_SIGNED_BYTES, SIGNED_TYPES, isSignedPathFor } from '@/lib/signed-contract.ts'

type Ctx = { params: Promise<{ gymId: string }> }
const fail = (status: number, error: string) => NextResponse.json({ error }, { status })
const drop = async (pathname: string) => { try { await del(pathname) } catch (e) { console.error('contrato assinado: could not delete', pathname, (e as Error).message) } }

export async function POST(req: NextRequest, ctx: Ctx) {
  const { gymId } = await ctx.params
  if (!isGymId(gymId)) return fail(404, 'Academia não encontrada.')
  if (!isSameOrigin(req.headers, req.headers.get('host'))) return fail(403, 'Pedido de outra origem recusado.')
  if (!blobConfigured()) return fail(503, 'O armazenamento de arquivos (Vercel Blob) não está ligado a este projeto.')
  const gym = await staffGym(gymId)
  if (!gym) return fail(403, 'Só a equipe da academia envia contratos.')
  const body = await req.json().catch(() => null) as { studentId?: unknown; pathname?: unknown; fileName?: unknown } | null
  const pathname = typeof body?.pathname === 'string' ? body.pathname : ''
  if (!isSignedPathFor(gymId, pathname)) return fail(400, 'O arquivo precisa estar na pasta desta academia.')
  const stored = await head(pathname).catch(() => null)
  if (!stored) return fail(400, 'O arquivo não chegou ao armazenamento. Envie de novo.')
  if (stored.size > MAX_SIGNED_BYTES || !SIGNED_TYPES[stored.contentType]) {
    await drop(pathname)
    return fail(400, 'Envie um PDF ou uma foto (JPEG, PNG ou WebP) de até 10 MB.')
  }
  const res = await apiFetch(`/api/academia/contrato/assinado?gym=${encodeURIComponent(gym.slug)}`, {
    method: 'POST',
    body: JSON.stringify({ studentId: body?.studentId, pathname, contentType: stored.contentType, size: stored.size, fileName: body?.fileName })
  })
  const out = await res.json().catch(() => ({})) as { error?: string }
  if (!res.ok) { await drop(pathname); return fail(res.status, out.error || 'Não foi possível registrar o contrato.') }
  return NextResponse.json(out)
}
