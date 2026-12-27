// Regras da ponte entre o navegador e a API (app/bff e app/api/sessao). Funções puras.

// Só estes caminhos da API passam pela ponte. Nada do app do aluno (treinos, dados, coach).
const ALLOWED: RegExp[] = [
  /^\/api\/academia\/(minhas|alunos|alunos\/status|alunos\/senha|alunos\/responsavel|alunos\/plano|alunos\/cancelar|alunos\/editar|mensalidades|planos|planos\/ativar|equipe|equipe\/remover|equipamentos|equipamentos\/situacao|equipamentos\/editar|equipamentos\/excluir|equipamentos\/historico|equipamentos\/avisos|equipamentos\/avisos\/resolver|etiquetas\/cores|kit|contrato|contrato\/comprovante|contrato\/assinados|catraca|catraca\/entrada|mercadopago|mercadopago\/conectar|mercadopago\/desconectar|assinaturas|assinaturas\/acao|assinaturas\/sincronizar)$/,
  /^\/api\/admin\/academias(\/update)?$/
]

export function isAllowedApiPath(path: string): boolean {
  return ALLOWED.some(re => re.test(path))
}

// Um POST só vale se veio de uma página do próprio painel. Sec-Fetch-Site é escrito pelo
// navegador e nenhuma página o forja; sem ele, o Origin tem de ser o host do painel.
export function isSameOrigin(headers: { get(name: string): string | null }, host: string | null): boolean {
  const site = headers.get('sec-fetch-site')
  if (site) return site === 'same-origin'
  const origin = headers.get('origin')
  if (!origin || !host) return false
  try { return new URL(origin).host === host } catch { return false }
}

// A API responde o login com Set-Cookie "gymsid=..." (ou "__Host-gymsid=..." em HTTPS).
// Guardamos o par nome=valor para mandar de volta em cada chamada.
export function apiSessionFromSetCookie(setCookies: string[]): string | null {
  for (const line of setCookies) {
    const first = line.split(';')[0].trim()
    const eq = first.indexOf('=')
    if (eq < 1) continue
    const name = first.slice(0, eq)
    const value = first.slice(eq + 1)
    if (/^(__Host-)?gymsid$/.test(name) && value) return `${name}=${value}`
  }
  return null
}

export type LoginKind = 'admin' | 'academias'

export type Gym = {
  id: string; slug: string; name: string; city?: string; status: string
  logoUrl?: string; brand?: { primary: string; accent: string }; role: string
}

export type Me = { user: { id: string; name: string; admin: boolean }; gyms: Gym[] }

// Para onde vai quem entrou, ou por que foi recusado.
export function afterLogin(kind: LoginKind, me: Me): { ok: true; redirect: string } | { ok: false; error: string } {
  if (kind === 'admin') {
    return me.user.admin ? { ok: true, redirect: '/admin' } : { ok: false, error: 'Esta conta não é de administrador.' }
  }
  if (me.gyms.length === 0) return { ok: false, error: 'Esta conta não faz parte da equipe de nenhuma academia.' }
  if (me.gyms.length === 1) return { ok: true, redirect: `/academias/${me.gyms[0].slug}` }
  return { ok: true, redirect: '/academias' }
}
