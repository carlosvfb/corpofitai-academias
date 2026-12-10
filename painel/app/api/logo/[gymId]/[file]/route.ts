// Leitura PÚBLICA do logo de uma academia: o app do aluno mostra na tela de login e o build do APK
// usa como ícone. O arquivo tem nome único por envio, então pode ficar em cache para sempre.
import { NextResponse, type NextRequest } from 'next/server'
import { get } from '@vercel/blob'
import { isGymId } from '@/lib/apk.ts'
import { CONTENT_TYPE_OF, isLogoPathFor } from '@/lib/logo.ts'
import { blobConfigured } from '@/lib/apk-server.ts'

type Ctx = { params: Promise<{ gymId: string; file: string }> }
const notFound = () => NextResponse.json({ error: 'Logo não encontrado.' }, { status: 404 })

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { gymId, file } = await ctx.params
  const pathname = `logos/${gymId}/${file}`
  if (!isGymId(gymId) || !isLogoPathFor(gymId, pathname) || !blobConfigured()) return notFound()
  const blob = await get(pathname, { access: 'private' }).catch(() => null)
  if (!blob || blob.statusCode !== 200) return notFound()
  return new Response(blob.stream, {
    headers: {
      'Content-Type': CONTENT_TYPE_OF[file.split('.').pop() || ''] || 'application/octet-stream',
      'Content-Length': String(blob.blob.size),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      // O app do aluno mora em outro domínio (a API): ele precisa poder exibir a imagem.
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Access-Control-Allow-Origin': '*'
    }
  })
}
