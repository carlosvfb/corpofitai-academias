// Os dados de uma academia inteira, só para o super-admin (Acordo de Tratamento de Dados, Cláusula 9):
//   GET  baixa tudo num arquivo JSON (a API manda em fluxo; aqui só repassa)
//   POST { confirm, removeAccounts } apaga a academia na API e, depois, o logo e os APKs no Blob
import { NextResponse, type NextRequest } from 'next/server'
import { del, list } from '@vercel/blob'
import { isSameOrigin } from '@/lib/bff.ts'
import { isGymId } from '@/lib/apk.ts'
import { adminSession, blobConfigured } from '@/lib/apk-server.ts'
import { apiFetch } from '@/lib/session.ts'

type Ctx = { params: Promise<{ gymId: string }> }
const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

// Tudo o que estiver nas pastas da academia no Blob. Falha aqui não desfaz a exclusão: é dito na resposta.
async function dropFolder(prefix: string): Promise<number> {
  let cursor: string | undefined
  let gone = 0
  do {
    const page = await list({ prefix, cursor, limit: 1000 })
    if (page.blobs.length) { await del(page.blobs.map(b => b.url)); gone += page.blobs.length }
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return gone
}

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { gymId } = await ctx.params
  if (!isGymId(gymId)) return fail(404, 'Academia não encontrada.')
  const session = await adminSession()
  if (!session) return fail(403, 'Só o administrador exporta os dados de uma academia.')
  const res = await apiFetch(`/api/admin/academias/exportar?id=${encodeURIComponent(gymId)}`, { session })
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({})) as { error?: string }
    return fail(res.status || 502, body.error || 'A API não entregou a exportação.')
  }
  return new Response(res.body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': res.headers.get('content-disposition') || `attachment; filename="academia-${gymId}.json"`,
      'Cache-Control': 'no-store'
    }
  })
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { gymId } = await ctx.params
  if (!isGymId(gymId)) return fail(404, 'Academia não encontrada.')
  if (!isSameOrigin(req.headers, req.headers.get('host'))) return fail(403, 'Pedido de outra origem recusado.')
  const session = await adminSession()
  if (!session) return fail(403, 'Só o administrador apaga uma academia.')
  const input = await req.json().catch(() => null) as { confirm?: unknown; removeAccounts?: unknown } | null
  const res = await apiFetch('/api/admin/academias/excluir', {
    method: 'POST', session,
    body: JSON.stringify({ id: gymId, confirm: typeof input?.confirm === 'string' ? input.confirm : '', removeAccounts: input?.removeAccounts === true })
  })
  const out = await res.json().catch(() => ({})) as { error?: string; removedAccounts?: number; blobPrefixes?: string[] }
  if (!res.ok) return fail(res.status, out.error || 'A API recusou a exclusão.')
  let files = 0
  let filesError = ''
  if (blobConfigured()) {
    for (const prefix of out.blobPrefixes || []) {
      if (!prefix.endsWith(`/${gymId}/`)) continue
      try { files += await dropFolder(prefix) } catch (e) { filesError = (e as Error).message; console.error('academia-dados: could not delete', prefix, filesError) }
    }
  }
  return NextResponse.json({ ok: true, removedAccounts: out.removedAccounts || 0, files, filesError })
}
