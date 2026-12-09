// Ponte do navegador para a API: só os caminhos de academia e do cadastro de academias
// (lib/bff.ts), com a sessão guardada no cookie do painel. A API decide as permissões.
import { NextResponse, type NextRequest } from 'next/server'
import { apiFetch, readApiSession } from '@/lib/session.ts'
import { isAllowedApiPath, isSameOrigin } from '@/lib/bff.ts'

const MAX_BODY = 64 * 1024

async function forward(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }, method: 'GET' | 'POST') {
  const { path } = await ctx.params
  const apiPath = '/' + path.map(encodeURIComponent).join('/')
  if (!isAllowedApiPath(apiPath)) return NextResponse.json({ error: 'não encontrado' }, { status: 404 })
  if (method === 'POST' && !isSameOrigin(req.headers, req.headers.get('host'))) {
    return NextResponse.json({ error: 'Pedido de outra origem recusado.' }, { status: 403 })
  }
  const session = await readApiSession()
  if (!session) return NextResponse.json({ error: 'Sua sessão terminou. Entre de novo.' }, { status: 401 })

  let body: string | undefined
  if (method === 'POST') {
    body = await req.text()
    if (body.length > MAX_BODY) return NextResponse.json({ error: 'Pedido grande demais.' }, { status: 413 })
  }
  try {
    const res = await apiFetch(apiPath + req.nextUrl.search, { method, body, session })
    const data = await res.json().catch(() => ({}))
    return NextResponse.json(data, { status: res.status })
  } catch {
    return NextResponse.json({ error: 'O servidor da academia não respondeu.' }, { status: 503 })
  }
}

export const GET = (req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) => forward(req, ctx, 'GET')
export const POST = (req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) => forward(req, ctx, 'POST')
