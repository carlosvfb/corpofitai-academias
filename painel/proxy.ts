// Checagem otimista: sem o cookie do painel, quem abre /admin ou /academias vai para o login certo.
// A checagem de verdade (papel e academias) fica nos layouts, que perguntam à API.
import { NextResponse, type NextRequest } from 'next/server'

const PANEL_COOKIE = 'painel_sessao'

export function proxy(req: NextRequest) {
  if (req.cookies.get(PANEL_COOKIE)?.value) return NextResponse.next()
  const login = req.nextUrl.pathname.startsWith('/admin') ? '/login/admin' : '/login/academias'
  return NextResponse.redirect(new URL(login, req.url))
}

export const config = {
  matcher: ['/admin/:path*', '/academias/:path*']
}
