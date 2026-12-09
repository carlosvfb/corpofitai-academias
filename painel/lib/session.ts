// Sessão do painel (só no servidor). O navegador guarda um cookie httpOnly do painel com a
// sessão da API; o painel a repassa em cada chamada. A API continua sendo a única dona dos dados,
// a mesma que o app do aluno usa.
import 'server-only'
import { cookies } from 'next/headers'
import type { Me } from './bff.ts'

export const PANEL_COOKIE = 'painel_sessao'
const SESSION_DAYS = 30

export const apiUrl = () => (process.env.API_URL || 'http://127.0.0.1:3000').replace(/\/$/, '')

export async function readApiSession(): Promise<string | null> {
  return (await cookies()).get(PANEL_COOKIE)?.value || null
}

export async function writeApiSession(value: string) {
  (await cookies()).set(PANEL_COOKIE, value, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 86400
  })
}

export async function clearApiSession() {
  (await cookies()).delete(PANEL_COOKIE)
}

// Chamada servidor a servidor. Sem cabeçalho Origin: a API trata como chamada de script,
// e a proteção contra CSRF fica no painel (lib/bff.ts isSameOrigin).
export async function apiFetch(path: string, init: { method?: string; body?: string; session?: string | null } = {}) {
  const session = init.session === undefined ? await readApiSession() : init.session
  return fetch(apiUrl() + path, {
    method: init.method || 'GET',
    body: init.body,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Cookie: session } : {})
    }
  })
}

// Quem está logado e quais academias pode abrir. null quando não há sessão válida.
export async function getMe(): Promise<Me | null> {
  const session = await readApiSession()
  if (!session) return null
  const res = await apiFetch('/api/academia/minhas', { session })
  if (!res.ok) return null
  return res.json() as Promise<Me>
}
