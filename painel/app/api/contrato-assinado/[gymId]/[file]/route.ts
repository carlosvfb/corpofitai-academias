// Abre um contrato assinado. Privado: só a equipe da academia (e o super-admin), nunca em cache.
import { NextResponse, type NextRequest } from 'next/server'
import { get } from '@vercel/blob'
import { isGymId } from '@/lib/apk.ts'
import { blobConfigured } from '@/lib/apk-server.ts'
import { staffGym } from '@/lib/staff-server.ts'
import { SIGNED_CONTENT_TYPE_OF, isSignedPathFor } from '@/lib/signed-contract.ts'

type Ctx = { params: Promise<{ gymId: string; file: string }> }
const notFound = () => NextResponse.json({ error: 'Arquivo não encontrado.' }, { status: 404 })

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { gymId, file } = await ctx.params
  const pathname = `contratos/${gymId}/${file}`
  if (!isGymId(gymId) || !isSignedPathFor(gymId, pathname) || !blobConfigured()) return notFound()
  if (!await staffGym(gymId)) return NextResponse.json({ error: 'Só a equipe da academia abre os contratos.' }, { status: 403 })
  const blob = await get(pathname, { access: 'private' }).catch(() => null)
  if (!blob || blob.statusCode !== 200) return notFound()
  return new Response(blob.stream, {
    headers: {
      'Content-Type': SIGNED_CONTENT_TYPE_OF[file.split('.').pop() || ''] || 'application/octet-stream',
      'Content-Length': String(blob.blob.size),
      'Content-Disposition': `inline; filename="${file}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  })
}
