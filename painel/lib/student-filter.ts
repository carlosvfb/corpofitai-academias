// Busca, filtros e páginas da lista de alunos do painel (sem tela, testados).
import type { Student } from './types.ts'

export const PAGE_SIZE = 30

export type Filters = {
  query: string
  status: '' | 'current' | 'ACTIVE' | 'ENROLLED' | 'SUSPENDED' | 'CANCELLED'   // current: todos menos cancelados
  payment: '' | 'paid' | 'open'
  plan: string                                                               // '' todos, '__none' sem plano
  debit: '' | 'authorized' | 'pending' | 'paused' | 'cancelled' | 'none'
  sort: 'name' | 'recent'
}

export const EMPTY_FILTERS: Filters = { query: '', status: '', payment: '', plan: '', debit: '', sort: 'name' }

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const digits = (s: string) => s.replace(/\D/g, '')

function matches(s: Student, q: string, qDigits: string): boolean {
  if (!q) return true
  if (plain(s.name).includes(q) || s.email.toLowerCase().includes(q)) return true
  return qDigits.length >= 3 && (digits(s.cpf || '').includes(qDigits) || digits(s.phone || '').includes(qDigits))
}

/** `debitOf(id)`: a situação do débito no cartão do aluno ('' quando não tem). */
export function filterStudents(list: Student[], f: Filters, debitOf: (id: string) => string): Student[] {
  const q = plain(f.query.trim())
  const qDigits = digits(f.query)
  const out = list.filter(s =>
    matches(s, q, qDigits) &&
    (!f.status || (f.status === 'current' ? s.status !== 'CANCELLED' : s.status === f.status)) &&
    (!f.payment || (f.payment === 'paid') === !!s.paidThisMonth) &&
    (!f.plan || (f.plan === '__none' ? !s.planName : s.planName === f.plan)) &&
    (!f.debit || (f.debit === 'none' ? !debitOf(s.id) : debitOf(s.id) === f.debit)))
  return out.sort(f.sort === 'recent'
    ? (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    : (a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }))
}

export function paginate<T>(items: T[], page: number) {
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages)
  const start = (p - 1) * PAGE_SIZE
  const slice = items.slice(start, start + PAGE_SIZE)
  return { items: slice, page: p, pages, from: slice.length ? start + 1 : 0, to: start + slice.length, total: items.length }
}

export type PeriodFilters = { query: string; paid: '' | 'paid' | 'open'; method: string }
export const EMPTY_PERIOD_FILTERS: PeriodFilters = { query: '', paid: '', method: '' }

type PeriodLike = { name: string; paid: boolean; payment: { method: string } | null }

/** A situação do mês (Mensalidades): por nome, pago ou em aberto e forma de pagamento. */
export function filterPeriodRows<T extends PeriodLike>(rows: T[], f: PeriodFilters): T[] {
  const q = plain(f.query.trim())
  return rows
    .filter(r => (!q || plain(r.name).includes(q)) &&
      (!f.paid || (f.paid === 'paid') === r.paid) &&
      (!f.method || r.payment?.method === f.method))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }))
}
