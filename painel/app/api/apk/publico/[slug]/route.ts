// O APK atual de uma academia, para o aluno atualizar o app (o aviso "Nova versão" do app abre este
// endereço). É o mesmo arquivo que a academia já entrega aos alunos; vem do Blob privado em fluxo.
import { type NextRequest } from 'next/server'
import { get } from '@vercel/blob'
import { contentDisposition, downloadName, isApkPathFor } from '@/lib/apk.ts'
import { isSlug } from '@/lib/apk-build.ts'
import { blobConfigured } from '@/lib/apk-server.ts'
import { apiAsBuild } from '@/lib/build-server.ts'

type Ctx = { params: Promise<{ slug: string }> }
const notFound = () => new Response('Este app ainda não tem uma versão para baixar.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { slug } = await ctx.params
  if (!isSlug(slug) || !blobConfigured()) return notFound()
  const res = await apiAsBuild(`/api/academias/apk-ci?slug=${encodeURIComponent(slug)}`)
  if (!res.ok) return notFound()
  const { id, apk } = await res.json() as { id: string; apk: { pathname: string; version?: string } }
  if (!apk || !isApkPathFor(id, apk.pathname)) return notFound()
  const blob = await get(apk.pathname, { access: 'private', useCache: false }).catch(() => null)
  if (!blob || blob.statusCode !== 200) return notFound()
  return new Response(blob.stream, {
    headers: {
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Length': String(blob.blob.size),
      'Content-Disposition': contentDisposition(downloadName({ slug }, apk)),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  })
}
