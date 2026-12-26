// Primeiro acesso da equipe pelo painel: cria a conta na API (só quem uma academia convidou como
// gerente ou recepção, a API confere) e já abre a sessão do painel, como o login.
import { NextResponse, type NextRequest } from 'next/server'
import { apiFetch, writeApiSession } from '@/lib/session.ts'
import { afterLogin, apiSessionFromSetCookie, isSameOrigin, type Me } from '@/lib/bff.ts'
import { firstAccessError, firstAccessProblem } from '@/lib/first-access.ts'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req.headers, req.headers.get('host'))) return fail(403, 'Pedido de outra origem recusado.')
  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  const form = {
    name: typeof body?.name === 'string' ? body.name.trim().slice(0, 40) : '',
    email: typeof body?.email === 'string' ? body.email.trim().slice(0, 120) : '',
    password: typeof body?.password === 'string' ? body.password.slice(0, 200) : '',
    confirm: typeof body?.confirm === 'string' ? body.confirm.slice(0, 200) : ''
  }
  const problem = firstAccessProblem(form)
  if (problem) return fail(400, problem)

  let created: Response
  try {
    created = await apiFetch('/api/register/password', { method: 'POST', session: null, body: JSON.stringify({ name: form.name, email: form.email, password: form.password, panel: true }) })
  } catch {
    return fail(503, 'O servidor da academia não respondeu. Tente de novo em instantes.')
  }
  if (!created.ok) {
    const data = await created.json().catch(() => ({})) as { code?: string }
    return fail(created.status === 429 ? 429 : 400, firstAccessError(created.status, data.code))
  }
  const session = apiSessionFromSetCookie(created.headers.getSetCookie())
  if (!session) return fail(502, 'A conta foi criada, mas a sessão não abriu. Entre com o e-mail e a senha na tela de login.')

  const meRes = await apiFetch('/api/academia/minhas', { session })
  if (!meRes.ok) return fail(502, 'A conta foi criada. Entre com o e-mail e a senha na tela de login.')
  const verdict = afterLogin('academias', await meRes.json() as Me)
  if (!verdict.ok) return fail(403, verdict.error)
  await writeApiSession(session)
  return NextResponse.json({ redirect: verdict.redirect })
}
