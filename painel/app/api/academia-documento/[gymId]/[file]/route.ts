// Abre um documento da academia com a plataforma. Privado: só o super-admin, nunca em cache.
import { NextResponse, type NextRequest } from 'next/server'
import { get } from '@vercel/blob'
import { isGymId } from '@/lib/apk.ts'
import { adminSession, blobConfigured, findAdminGym } from '@/lib/apk-server.ts'
import { GYM_DOC_CONTENT_TYPE_OF, gymDocFileOf } from '@/lib/gym-docs.ts'

type Ctx = { params: Promise<{ gymId: string; file: string }> }
const notFound = () => NextResponse.json({ error: 'Arquivo não encontrado.' }, { status: 404 })

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { gymId, file } = await ctx.params
  const pathname = isGymId(gymId) ? gymDocFileOf(gymId, file) : null
  if (!pathname || !blobConfigured()) return notFound()
  const session = await adminSession()
  if (!session) return NextResponse.json({ error: 'Só o administrador abre os contratos das academias.' }, { status: 403 })
  const gym = await findAdminGym(session, gymId)
  const doc = gym?.documents?.find(d => d.pathname === pathname)
  if (!doc) return notFound()
  const blob = await get(pathname, { access: 'private' }).catch(() => null)
  if (!blob || blob.statusCode !== 200) return notFound()
  const name = doc.fileName.replace(/[^\w .()-]/g, '_') || file
  return new Response(blob.stream, {
    headers: {
      'Content-Type': GYM_DOC_CONTENT_TYPE_OF[file.split('.').pop() || ''] || 'application/octet-stream',
      'Content-Length': String(blob.blob.size),
      'Content-Disposition': `inline; filename="${name}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  })
}
