// O workflow do GitHub terminou: grava o APK novo na API (e apaga o antigo do Blob) ou marca a falha.
// Só com o token do build.
import { NextResponse, type NextRequest } from 'next/server'
import { del, head } from '@vercel/blob'
import { isApkPathFor } from '@/lib/apk.ts'
import { parseCiResult } from '@/lib/apk-build.ts'
import { apiAsBuild, fromWorkflow } from '@/lib/build-server.ts'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

async function dropBlob(pathname: string | undefined) {
  if (!pathname) return
  try { await del(pathname) } catch (e) { console.error('apk ci: could not delete', pathname, (e as Error).message) }
}

export async function POST(req: NextRequest) {
  if (!fromWorkflow(req.headers.get('authorization'))) return fail(401, 'Token do build inválido.')
  const result = parseCiResult(await req.json().catch(() => null))
  if (!result) return fail(400, 'Resultado do build inválido.')

  if ('failed' in result) {
    const res = await apiAsBuild('/api/academias/apk-ci', { method: 'POST', body: JSON.stringify({ id: result.gymId, failed: result.failed }) })
    return res.ok ? NextResponse.json({ ok: true }) : fail(res.status, 'A API recusou a falha do build.')
  }

  if (!isApkPathFor(result.gymId, result.pathname)) return fail(400, 'O arquivo precisa estar na pasta da academia.')
  const stored = await head(result.pathname).catch(() => null)
  if (!stored) return fail(400, 'O APK não chegou ao armazenamento.')
  const filename = result.pathname.slice(result.pathname.lastIndexOf('/') + 1)
  const res = await apiAsBuild('/api/academias/apk-ci', {
    method: 'POST',
    body: JSON.stringify({ id: result.gymId, apk: { pathname: result.pathname, size: stored.size, version: result.version, filename, sha256: result.sha256 } })
  })
  const body = await res.json().catch(() => ({})) as { error?: string; previous?: { pathname?: string } | null }
  if (!res.ok) {
    await dropBlob(result.pathname)
    return fail(res.status, body.error || 'A API recusou o APK.')
  }
  if (body.previous?.pathname && body.previous.pathname !== result.pathname) await dropBlob(body.previous.pathname)
  return NextResponse.json({ ok: true })
}
