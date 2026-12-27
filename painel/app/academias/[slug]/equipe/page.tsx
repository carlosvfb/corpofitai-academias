'use client'
// Equipe da academia. O gerente adiciona e remove a recepção e os professores; o admin também mexe
// nos gerentes. Quem ainda não tem conta fica como convite: faz o primeiro acesso pelo app da
// academia com esse e-mail e já entra com a função. O professor monta os treinos dos alunos pelo app.
import { useState, type FormEvent } from 'react'
import { inviteHowTo, pendingInviteLine } from '@/lib/staff-invite.ts'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices } from '@/components/PageHead.tsx'
import { ROLE, canManage } from '@/lib/labels.ts'
import type { StaffInvite, StaffRow } from '@/lib/types.ts'
import Pager from '@/components/Pager.tsx'
import { paginate } from '@/lib/student-filter.ts'
import { EMPTY_TEAM_FILTERS, filterTeam, teamRows, type TeamFilters } from '@/lib/list-filter.ts'
import FiltersToggle, { activeFilters } from '@/components/FiltersToggle.tsx'

const ROLE_HINT: Record<string, string> = {
  reception: 'Entra pelo painel (Primeiro acesso em /login/academias): cadastra alunos e o cartão da mensalidade, troca planos, acompanha as mensalidades e libera a catraca. Não registra pagamento à mão nem ativa aluno.',
  professor: 'Trabalha pelo app: vê todos os alunos da academia, monta e edita os treinos e as rotinas de cada um, com a biblioteca de exercícios. Não entra no painel e não é cadastrado como aluno.',
  maintenance: 'Entra pelo painel (Primeiro acesso em /login/academias) e só vê os aparelhos: marca o que está em manutenção ou fora de uso, com motivo e previsão de volta, e resolve os problemas que os alunos avisam pelo app. Não vê alunos nem pagamentos.',
  manager: 'Tudo da recepção, mais a equipe, os planos e os equipamentos.'
}

export default function Equipe() {
  const { name, role } = useGym()
  const manager = canManage(role)
  const isAdmin = role === 'admin'
  const { data, error, setError, reload } = useGymData<{ staff: StaffRow[]; invites?: StaffInvite[] }>('/api/academia/equipe')
  const post = useGymPost()
  const [email, setEmail] = useState('')
  const [newRole, setNewRole] = useState('professor')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [filters, setFilters] = useState<TeamFilters>(EMPTY_TEAM_FILTERS)
  const [page, setPage] = useState(1)

  const canRemove = (r: string) => isAdmin || (role === 'manager' && (r === 'reception' || r === 'professor' || r === 'maintenance'))
  const invites = data?.invites || []
  const empty = data && data.staff.length === 0 && invites.length === 0
  const rows = teamRows(data?.staff || [], invites)
  const filtered = filterTeam(rows, filters)
  const shown = paginate(filtered, page)
  const filtering = JSON.stringify(filters) !== JSON.stringify(EMPTY_TEAM_FILTERS)
  const setFilter = <K extends keyof TeamFilters>(key: K, value: TeamFilters[K]) => { setFilters(f => ({ ...f, [key]: value })); setPage(1) }
  const toPage = (p: number) => { setPage(p); document.getElementById('lista-equipe')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

  async function add(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const r = await post<{ staff?: StaffRow; invite?: StaffInvite }>('/api/academia/equipe', { email, role: newRole })
      if (r.staff) setNotice(`${r.staff.name} agora é ${ROLE[r.staff.role] || r.staff.role}.`)
      else if (r.invite) setNotice(inviteHowTo(r.invite.role, r.invite.email, ROLE[r.invite.role] || r.invite.role, window.location.origin))
      setEmail('')
      await reload()
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  async function remove(row: StaffRow) {
    if (!window.confirm(`Remover ${row.name} da equipe?`)) return
    setError(''); setNotice('')
    try { await post('/api/academia/equipe/remover', { userId: row.userId }); setNotice(`${row.name} saiu da equipe.`); await reload() }
    catch (err) { setError((err as Error).message) }
  }

  async function cancelInvite(inv: StaffInvite) {
    if (!window.confirm(`Cancelar o convite de ${inv.email}?`)) return
    setError(''); setNotice('')
    try { await post('/api/academia/equipe/remover', { email: inv.email }); setNotice(`Convite de ${inv.email} cancelado.`); await reload() }
    catch (err) { setError((err as Error).message) }
  }

  return (
    <>
      <PageHead eyebrow={name} title="Equipe" />
      <Notices error={error} notice={notice} />
      <div className={manager ? 'grid grid-2' : 'grid'}>
        <section className="card" aria-label="Pessoas da equipe" id="lista-equipe">
          <div className="field"><label htmlFor="e-busca">Buscar</label><input id="e-busca" className="input" placeholder="Nome ou e-mail do convite" value={filters.query} onChange={e => setFilter('query', e.target.value)} /></div>
          <FiltersToggle active={activeFilters(filters, EMPTY_TEAM_FILTERS)} />
          <div className="form-row">
            <div className="field">
              <label htmlFor="e-role">Função</label>
              <select id="e-role" className="select" value={filters.role} onChange={e => setFilter('role', e.target.value)}>
                <option value="">Todas</option>
                <option value="manager">Gerente</option>
                <option value="reception">Recepção</option>
                <option value="professor">Professor</option>
                <option value="maintenance">Manutenção</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="e-kind">Situação</label>
              <select id="e-kind" className="select" value={filters.kind} onChange={e => setFilter('kind', e.target.value as TeamFilters['kind'])}>
                <option value="">Todos</option>
                <option value="member">Na equipe</option>
                <option value="invite">Convite pendente</option>
              </select>
            </div>
          </div>
          {filtering && <p className="muted" style={{ fontSize: 13, margin: '12px 0 0' }}>{filtered.length} de {rows.length} · <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setFilters(EMPTY_TEAM_FILTERS); setPage(1) }}>Limpar filtros</button></p>}
          {empty && <p className="empty">Ninguém na equipe ainda.</p>}
          {!empty && data && filtered.length === 0 && <p className="empty">Ninguém com esses filtros.</p>}
          <ul className="rows">
            {shown.items.map(r => r.staff ? (
              <li key={r.key} className="row">
                <div className="grow"><strong>{r.staff.name}</strong></div>
                <span className={`badge ${r.role === 'manager' ? 'badge-brand' : ''}`}>{ROLE[r.role] || r.role}</span>
                {canRemove(r.role) && <button className="btn btn-sm btn-danger" onClick={() => remove(r.staff!)}>Remover</button>}
              </li>
            ) : r.invite ? (
              <li key={r.key} className="row">
                <div className="grow"><strong>{r.invite.email}</strong><div className="muted small">{pendingInviteLine(r.role)}</div></div>
                <span className="badge">{ROLE[r.role] || r.role}</span>
                {canRemove(r.role) && <button className="btn btn-sm btn-danger" onClick={() => cancelInvite(r.invite!)}>Cancelar</button>}
              </li>
            ) : null)}
          </ul>
          <Pager {...shown} onPage={toPage} noun={['pessoa', 'pessoas']} />
        </section>
        {manager && (
          <section className="card" aria-labelledby="adicionar">
            <h2 id="adicionar" className="display">Adicionar</h2>
            <form onSubmit={add}>
              <div className="field"><label htmlFor="s-email">E-mail</label><input id="s-email" className="input" type="email" required maxLength={120} value={email} onChange={e => setEmail(e.target.value)} /></div>
              <div className="field">
                <label htmlFor="s-role">Função</label>
                <select id="s-role" className="select" value={newRole} onChange={e => setNewRole(e.target.value)}>
                  <option value="professor">Professor</option>
                  <option value="reception">Recepção</option>
                  <option value="maintenance">Manutenção</option>
                  {isAdmin && <option value="manager">Gerente</option>}
                </select>
                <p className="hint">{ROLE_HINT[newRole]}</p>
              </div>
              <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Salvando…' : 'Adicionar à equipe'}</button>
              <p className="hint">Se a pessoa ainda não tem conta, fica um convite: recepção, manutenção e gerente fazem o primeiro acesso no painel (/login/academias), o professor no app da academia, sempre com esse e-mail.</p>
            </form>
          </section>
        )}
      </div>
    </>
  )
}
