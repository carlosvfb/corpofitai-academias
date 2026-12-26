// Busca e filtros das listas de Equipe e Planos (sem tela, testados). As páginas vêm de student-filter.ts.
import type { Plan, StaffInvite, StaffRow } from './types.ts'

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const byName = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })

export type TeamRow = { key: string; label: string; role: string; staff?: StaffRow; invite?: StaffInvite }
export type TeamFilters = { query: string; role: string; kind: '' | 'member' | 'invite' }
export const EMPTY_TEAM_FILTERS: TeamFilters = { query: '', role: '', kind: '' }

/** Pessoas da equipe (por nome) e, depois delas, os convites ainda sem conta. */
export function teamRows(staff: StaffRow[], invites: StaffInvite[]): TeamRow[] {
  return [
    ...[...staff].sort((a, b) => byName(a.name, b.name)).map(s => ({ key: `u:${s.userId}`, label: s.name, role: s.role, staff: s })),
    ...[...invites].sort((a, b) => byName(a.email, b.email)).map(i => ({ key: `i:${i.email}`, label: i.email, role: i.role, invite: i }))
  ]
}

export function filterTeam(rows: TeamRow[], f: TeamFilters): TeamRow[] {
  const q = plain(f.query.trim())
  return rows.filter(r => (!q || plain(r.label).includes(q)) &&
    (!f.role || r.role === f.role) &&
    (!f.kind || (f.kind === 'invite') === !!r.invite))
}

export type PlanFilters = { query: string; status: '' | 'active' | 'paused'; sort: 'name' | 'cheap' | 'expensive' }
export const EMPTY_PLAN_FILTERS: PlanFilters = { query: '', status: '', sort: 'name' }

export function filterPlans(plans: Plan[], f: PlanFilters): Plan[] {
  const q = plain(f.query.trim())
  const out = plans.filter(p => (!q || plain(p.name).includes(q)) && (!f.status || (f.status === 'active') === p.active))
  return out.sort(f.sort === 'cheap' ? (a, b) => a.priceCents - b.priceCents
    : f.sort === 'expensive' ? (a, b) => b.priceCents - a.priceCents
      : (a, b) => byName(a.name, b.name))
}
