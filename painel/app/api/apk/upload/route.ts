// Autoriza o navegador do super-admin a enviar um APK direto ao Vercel Blob (privado). Uma função da
// Vercel não recebe mais que 4,5 MB por requisição; o arquivo nunca passa por aqui, só o pedido de
// permissão. A permissão vale para um caminho só, na pasta da academia, só .apk e até 300 MB.
import { NextResponse, type NextRequest } from 'next/server'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { isSameOrigin } from '@/lib/bff.ts'
import { APK_CONTENT_TYPES, MAX_APK_BYTES, isApkPathFor, parseClientPayload } from '@/lib/apk.ts'
import { adminSession, blobConfigured, findAdminGym } from '@/lib/apk-server.ts'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })
const TOKEN_MINUTES = 60

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req.headers, req.headers.get('host'))) return fail(403, 'Pedido de outra origem recusado.')
  const session = await adminSession()
  if (!session) return fail(403, 'Só o administrador envia APKs.')
  if (!blobConfigured()) return fail(503, 'O armazenamento de arquivos (Vercel Blob) não está ligado a este projeto.')

  const body = await req.json().catch(() => null) as HandleUploadBody | null
  // Só o pedido de permissão do navegador; o aviso de envio concluído não é usado (o painel registra depois).
  if (!body || body.type !== 'blob.generate-client-token') return fail(400, 'Pedido de envio inválido.')

  try {
    const result = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const payload = parseClientPayload(clientPayload)
        if (!payload) throw new Error('academia não informada')
        if (!isApkPathFor(payload.gymId, pathname)) throw new Error('caminho fora da pasta da academia')
        const gym = await findAdminGym(session, payload.gymId)
        if (!gym) throw new Error('academia não encontrada')
        return {
          allowedContentTypes: APK_CONTENT_TYPES,
          maximumSizeInBytes: MAX_APK_BYTES,
          addRandomSuffix: true,
          allowOverwrite: false,
          validUntil: Date.now() + TOKEN_MINUTES * 60_000
        }
      }
    })
    return NextResponse.json(result)
  } catch (e) {
    return fail(400, `Envio não autorizado: ${(e as Error).message}`)
  }
}
