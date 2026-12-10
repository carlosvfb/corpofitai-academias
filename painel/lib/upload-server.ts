// Envio direto do navegador ao Vercel Blob (privado), com a permissão assinada aqui no servidor.
// Usado pelo APK e pelo logo de cada academia. Funciona com o Blob ligado por OIDC (BLOB_STORE_ID) e
// com o token antigo (BLOB_READ_WRITE_TOKEN). Só o super-admin, só um caminho exato, só os tipos e o
// tamanho que quem chama definir.
import 'server-only'
import { NextResponse, type NextRequest } from 'next/server'
import { issueSignedToken } from '@vercel/blob'
import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client'
import { isSameOrigin } from './bff.ts'
import { parseClientPayload } from './apk.ts'
import { adminSession, blobConfigured, findAdminGym } from './apk-server.ts'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })
const TOKEN_MINUTES = 60

export type UploadRule = {
  label: string                       // "APKs", "logos": vai nas mensagens de erro
  contentTypes: string[]
  maxBytes: number
  isPathFor: (gymId: string, pathname: string) => boolean
}

export async function signedUpload(req: NextRequest, rule: UploadRule) {
  if (!isSameOrigin(req.headers, req.headers.get('host'))) return fail(403, 'Pedido de outra origem recusado.')
  const session = await adminSession()
  if (!session) return fail(403, `Só o administrador envia ${rule.label}.`)
  if (!blobConfigured()) return fail(503, 'O armazenamento de arquivos (Vercel Blob) não está ligado a este projeto.')

  const body = await req.json().catch(() => null) as HandleUploadPresignedBody | null
  // Só o pedido de permissão do navegador; o aviso de envio concluído não é usado (o painel registra depois).
  if (!body || body.type !== 'blob.generate-presigned-url') return fail(400, 'Pedido de envio inválido.')

  try {
    const result = await handleUploadPresigned({
      request: req,
      body,
      getSignedToken: async (pathname, clientPayload) => {
        const payload = parseClientPayload(clientPayload)
        if (!payload) throw new Error('academia não informada')
        if (!rule.isPathFor(payload.gymId, pathname)) throw new Error('caminho fora da pasta da academia')
        if (!await findAdminGym(session, payload.gymId)) throw new Error('academia não encontrada')
        const validUntil = Date.now() + TOKEN_MINUTES * 60_000
        const limits = { allowedContentTypes: rule.contentTypes, maximumSizeInBytes: rule.maxBytes, validUntil }
        const token = await issueSignedToken({ pathname, operations: ['put'], ...limits })
        // O nome já vem único de quem envia: a permissão vale para este caminho exato.
        return { token, urlOptions: { ...limits, addRandomSuffix: false, allowOverwrite: false } }
      }
    })
    return NextResponse.json(result)
  } catch (e) {
    console.error(`${rule.label} upload token:`, (e as Error).message)
    return fail(400, `Envio não autorizado: ${(e as Error).message}`)
  }
}
