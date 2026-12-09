// Login e logout do painel. O login usa a senha da conta (a mesma do app do aluno) na API e só
// abre o painel para quem tem o papel certo: admin do servidor em /login/admin, equipe de alguma
// academia em /login/academias.
import { NextResponse, type NextRequest } from 'next/server'
import { apiFetch, writeApiSession, clearApiSession, readApiSession } from '@/lib/session.ts'
import { afterLogin, apiSessionFromSetCookie, isSameOrigin, type LoginKind, type Me } from '@/lib/bff.ts'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req.headers, req.headers.get('host'))) return fail(403, 'Pedido de outra origem recusado.')
  const body = await req.json().catch(() => null) as { identifier?: unknown; password?: unknown; kind?: unknown } | null
  const identifier = typeof body?.identifier === 'string' ? body.identifier.trim().slice(0, 300) : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  const kind: LoginKind = body?.kind === 'admin' ? 'admin' : 'academias'
  if (!identifier || !password) return fail(400, 'Informe o nome ou e-mail e a senha.')

  let login: Response
  try {
    login = await apiFetch('/api/login/password', { method: 'POST', body: JSON.stringify({ identifier, password }), session: null })
  } catch {
    return fail(503, 'O servidor da academia não respondeu. Tente de novo em instantes.')
  }
  if (login.status === 429) return fail(429, 'Muitas tentativas. Espere um pouco e tente de novo.')
  if (!login.ok) return fail(401, 'Nome, e-mail ou senha incorretos.')

  const session = apiSessionFromSetCookie(login.headers.getSetCookie())
  if (!session) return fail(502, 'O servidor não abriu a sessão. Confira se o login por senha está ligado na API.')

  const meRes = await apiFetch('/api/academia/minhas', { session })
  if (!meRes.ok) return fail(502, 'Não foi possível carregar suas academias.')
  const verdict = afterLogin(kind, await meRes.json() as Me)
  if (!verdict.ok) {
    await apiFetch('/api/logout', { method: 'POST', session }).catch(() => null)
    return fail(403, verdict.error)
  }
  await writeApiSession(session)
  return NextResponse.json({ redirect: verdict.redirect })
}

export async function DELETE(req: NextRequest) {
  if (!isSameOrigin(req.headers, req.headers.get('host'))) return fail(403, 'Pedido de outra origem recusado.')
  const session = await readApiSession()
  if (session) await apiFetch('/api/logout', { method: 'POST', session }).catch(() => null)
  await clearApiSession()
  return NextResponse.json({ ok: true })
}
