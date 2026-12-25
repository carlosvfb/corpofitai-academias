// O workflow do GitHub envia o APK pronto direto ao Vercel Blob privado; aqui só a permissão, como
// no envio do super-admin (lib/upload-server.ts), mas autorizada pelo token do build em vez da sessão.
import { NextResponse, type NextRequest } from 'next/server'
import { issueSignedToken } from '@vercel/blob'
import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client'
import { APK_CONTENT_TYPES, MAX_APK_BYTES, isApkPathFor, parseClientPayload } from '@/lib/apk.ts'
import { blobConfigured } from '@/lib/apk-server.ts'
import { fromWorkflow } from '@/lib/build-server.ts'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })
const TOKEN_MINUTES = 30

export async function POST(req: NextRequest) {
  if (!fromWorkflow(req.headers.get('authorization'))) return fail(401, 'Token do build inválido.')
  if (!blobConfigured()) return fail(503, 'O Vercel Blob não está ligado ao painel.')
  const body = await req.json().catch(() => null) as HandleUploadPresignedBody | null
  if (!body || body.type !== 'blob.generate-presigned-url') return fail(400, 'Pedido de envio inválido.')
  try {
    const result = await handleUploadPresigned({
      request: req,
      body,
      getSignedToken: async (pathname, clientPayload) => {
        const payload = parseClientPayload(clientPayload)
        if (!payload || !isApkPathFor(payload.gymId, pathname)) throw new Error('caminho fora da pasta da academia')
        const validUntil = Date.now() + TOKEN_MINUTES * 60_000
        const limits = { allowedContentTypes: APK_CONTENT_TYPES, maximumSizeInBytes: MAX_APK_BYTES, validUntil }
        const token = await issueSignedToken({ pathname, operations: ['put'], ...limits })
        return { token, urlOptions: { ...limits, addRandomSuffix: false, allowOverwrite: false } }
      }
    })
    return NextResponse.json(result)
  } catch (e) {
    console.error('apk ci upload token:', (e as Error).message)
    return fail(400, `Envio não autorizado: ${(e as Error).message}`)
  }
}
