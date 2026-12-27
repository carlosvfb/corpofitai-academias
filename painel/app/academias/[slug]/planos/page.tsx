'use client'
// Planos da academia. A recepção vê; só o gerente (ou o admin) cria e ativa ou pausa.
import { useState, type FormEvent } from 'react'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices } from '@/components/PageHead.tsx'
import { canManage } from '@/lib/labels.ts'
import { formatBRL, reaisToCents } from '@/lib/money.ts'
import type { Plan } from '@/lib/types.ts'
import Pager from '@/components/Pager.tsx'
import { paginate } from '@/lib/student-filter.ts'
import { EMPTY_PLAN_FILTERS, filterPlans, type PlanFilters } from '@/lib/list-filter.ts'
import FiltersToggle, { activeFilters } from '@/components/FiltersToggle.tsx'

export default function Planos() {
  const { name, role } = useGym()
  const manager = canManage(role)
  const { data, error, setError, reload } = useGymData<{ plans: Plan[] }>('/api/academia/planos')
  const post = useGymPost()
  const [planName, setPlanName] = useState('')
  const [price, setPrice] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [filters, setFilters] = useState<PlanFilters>(EMPTY_PLAN_FILTERS)
  const [page, setPage] = useState(1)
  const all = data?.plans ?? []
  const filtered = filterPlans(all, filters)
  const shown = paginate(filtered, page)
  const filtering = filters.query !== '' || filters.status !== ''
  const setFilter = <K extends keyof PlanFilters>(key: K, value: PlanFilters[K]) => { setFilters(f => ({ ...f, [key]: value })); setPage(1) }
  const toPage = (p: number) => { setPage(p); document.getElementById('lista-planos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

  async function create(e: FormEvent) {
    e.preventDefault()
    setError(''); setNotice('')
    const priceCents = reaisToCents(price)
    if (!Number.isFinite(priceCents) || priceCents <= 0) return setError('Informe o valor em reais, por exemplo 99,90.')
    setBusy(true)
    try {
      await post('/api/academia/planos', { name: planName, priceCents })
      setNotice(`Plano "${planName}" criado.`)
      setPlanName(''); setPrice('')
      await reload()
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  async function toggle(plan: Plan) {
    setError(''); setNotice('')
    try { await post('/api/academia/planos/ativar', { id: plan.id, active: !plan.active }); await reload() }
    catch (err) { setError((err as Error).message) }
  }

  return (
    <>
      <PageHead eyebrow={name} title="Planos" />
      <Notices error={error} notice={notice} />
      <div className={manager ? 'grid grid-2' : 'grid'}>
        <section className="card" aria-label="Lista de planos" id="lista-planos">
          <div className="field"><label htmlFor="pl-busca">Buscar</label><input id="pl-busca" className="input" placeholder="Nome do plano" value={filters.query} onChange={e => setFilter('query', e.target.value)} /></div>
          <FiltersToggle active={activeFilters(filters, EMPTY_PLAN_FILTERS)} />
          <div className="form-row">
            <div className="field">
              <label htmlFor="pl-status">Situação</label>
              <select id="pl-status" className="select" value={filters.status} onChange={e => setFilter('status', e.target.value as PlanFilters['status'])}>
                <option value="">Ativos e pausados</option>
                <option value="active">Ativos</option>
                <option value="paused">Pausados</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="pl-sort">Ordem</label>
              <select id="pl-sort" className="select" value={filters.sort} onChange={e => setFilter('sort', e.target.value as PlanFilters['sort'])}>
                <option value="name">Nome (A a Z)</option>
                <option value="cheap">Menor valor</option>
                <option value="expensive">Maior valor</option>
              </select>
            </div>
          </div>
          {filtering && <p className="muted" style={{ fontSize: 13, margin: '12px 0 0' }}>{filtered.length} de {all.length} planos · <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setFilters(EMPTY_PLAN_FILTERS); setPage(1) }}>Limpar filtros</button></p>}
          {data && all.length === 0 && <p className="empty">Nenhum plano cadastrado.</p>}
          {data && all.length > 0 && filtered.length === 0 && <p className="empty">Nenhum plano com esses filtros.</p>}
          <ul className="rows">
            {shown.items.map(p => (
              <li key={p.id} className="row">
                <div className="grow"><strong>{p.name}</strong><div className="sub">{formatBRL(p.priceCents)} por mês</div></div>
                <span className={`badge ${p.active ? 'badge-ok' : ''}`}>{p.active ? 'Ativo' : 'Pausado'}</span>
                {manager && <button className="btn btn-sm" onClick={() => toggle(p)}>{p.active ? 'Pausar' : 'Ativar'}</button>}
              </li>
            ))}
          </ul>
          <Pager {...shown} onPage={toPage} noun={['plano', 'planos']} />
        </section>
        {manager && (
          <section className="card" aria-labelledby="novo-plano">
            <h2 id="novo-plano" className="display">Novo plano</h2>
            <form onSubmit={create}>
              <div className="field"><label htmlFor="p-nome">Nome</label><input id="p-nome" className="input" required maxLength={60} value={planName} onChange={e => setPlanName(e.target.value)} /></div>
              <div className="field"><label htmlFor="p-valor">Valor mensal (R$)</label><input id="p-valor" className="input" inputMode="decimal" placeholder="99,90" required value={price} onChange={e => setPrice(e.target.value)} /></div>
              <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Salvando…' : 'Criar plano'}</button>
            </form>
          </section>
        )}
      </div>
    </>
  )
}
