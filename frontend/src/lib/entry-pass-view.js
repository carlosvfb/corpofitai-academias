// The gym entry pass (views/EntryPass.jsx): what its status line says and when the QR is fetched
// again. Pure, so the rules have a test beside them.
//
// Gym apps are Brazilian and run in pt-BR only, so these texts are Portuguese as they are, not
// t() keys for the 26 openGym language packs.

/** Seconds a pass stays on screen before the next one is fetched, within sane bounds. */
export const MIN_REFRESH_SEC = 5
export const MAX_REFRESH_SEC = 50
export const RETRY_SEC = 10

/** How long until the next fetch: refreshSec from the server, never past the pass's own expiry. */
export function nextFetchMs(pass, nowMs) {
  if (!pass) return RETRY_SEC * 1000
  const wanted = Math.min(Math.max(Number(pass.refreshSec) || 20, MIN_REFRESH_SEC), MAX_REFRESH_SEC) * 1000
  const left = Number(pass.expiresAt) - nowMs - 5000
  return Math.max(1000, Math.min(wanted, Number.isFinite(left) ? left : wanted))
}

/** A pass shown after its expiry would only be refused at the turnstile. */
export const passExpired = (pass, nowMs) => !pass || !(Number(pass.expiresAt) > nowMs)

const REFUSED = {
  unpaid: ['Mensalidade do mês em aberto', 'A catraca não libera até o pagamento. Fale com a recepção.'],
  suspended: ['Matrícula suspensa', 'Fale com a recepção para liberar sua entrada.'],
  cancelled: ['Matrícula cancelada', 'Fale com a recepção para voltar a treinar.'],
  'not-active': ['Matrícula ainda não ativa', 'Fale com a recepção para ativar sua entrada.'],
}

/** The status line under the QR: { tone: 'ok' | 'warn' | 'bad', title, sub }. */
export function accessLine(access) {
  if (access?.allowed) return { tone: 'ok', title: 'Entrada liberada', sub: 'Mensalidade em dia. Mostre o QR na catraca.' }
  const [title, sub] = REFUSED[access?.reason] || ['Entrada não liberada', 'Fale com a recepção.']
  return { tone: access?.reason === 'unpaid' ? 'warn' : 'bad', title, sub }
}

/** What to show when the pass could not be fetched, from the error api() threw. */
export function passError(err) {
  if (err?.status === 404 && err?.data?.code === 'not-student') {
    return { title: 'Conta não cadastrada nesta academia', sub: 'Peça para a recepção cadastrar você com o mesmo e-mail desta conta.' }
  }
  if (err?.status === 401) return { title: 'Entre na sua conta', sub: 'O QR de entrada aparece depois que você entra.' }
  return { title: 'Sem conexão', sub: 'O QR muda a cada poucos segundos e precisa de internet. Tentando de novo…' }
}
