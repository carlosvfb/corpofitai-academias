// Débito automático do Mercado Pago no painel: textos e regras pequenas, sem tela (testadas).

export type SubStatus = 'pending' | 'authorized' | 'paused' | 'cancelled'
export type Subscription = {
  status: SubStatus; amountCents: number; nextPaymentDate: string; lastChargedDate: string
  chargedCount: number; initPoint: string; createdAt: number; syncedAt: number
}
export type StudentDebit = { studentId: string; name: string; email: string; planName: string; status: string; price: number; subscription: Subscription | null }
export type MpConnection = { configured: boolean; connected: boolean; needsReauth?: boolean; sellerId?: string; publicKey?: string; canConnect?: boolean; liveMode?: boolean | null }

export const SUB_LABEL: Record<SubStatus, string> = {
  pending: 'Cartão não cadastrado', authorized: 'Débito ativo', paused: 'Débito pausado', cancelled: 'Débito cancelado'
}
export const SUB_BADGE: Record<SubStatus, string> = { pending: 'badge-warn', authorized: 'badge-ok', paused: 'badge-warn', cancelled: 'badge-bad' }

/** "20/01/2027" a partir de uma data ISO do Mercado Pago, ou '' quando não há. */
export function shortDate(iso: string): string {
  const ms = Date.parse(iso || '')
  return Number.isFinite(ms) ? new Date(ms).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : ''
}

/** O que a recepção pode fazer com o débito de um aluno. */
export function debitActions(d: StudentDebit): Array<'qr' | 'card' | 'pause' | 'reactivate' | 'cancel' | 'link'> {
  const s = d.subscription?.status
  if (!d.price) return []
  // Primeiro o QR no balcão: o aluno cadastra o cartão no próprio celular, logado no Mercado Pago, e o
  // antifraude aprova. Digitar o cartão aqui fica como alternativa, e o link para mandar depois.
  if (!s || s === 'cancelled') return ['qr', 'card', 'link']
  if (s === 'pending') return ['qr', 'card', 'link', 'cancel']
  if (s === 'authorized') return ['pause', 'cancel']
  return ['reactivate', 'cancel']
}

/** Uma linha curta: situação e próxima cobrança. */
export function debitLine(d: StudentDebit): string {
  if (!d.price) return 'Escolha um plano com valor para ligar o débito automático'
  const s = d.subscription
  if (!s) return 'Sem débito automático'
  const next = shortDate(s.nextPaymentDate)
  return s.status === 'authorized' && next ? `${SUB_LABEL.authorized} · próxima cobrança ${next}` : SUB_LABEL[s.status]
}

/** O CPF só com números, ou '' quando não tem 11 dígitos. */
export function cpfDigits(text: string): string {
  const d = String(text || '').replace(/\D/g, '')
  return d.length === 11 ? d : ''
}
