'use client'
// Manutenção dos aparelhos: o que está parado, os problemas que os alunos avisaram pelo app e a
// situação de cada aparelho, com motivo, previsão de volta e histórico. Gerente, recepção e a
// função Manutenção (que só vê esta tela). Quando um aparelho para, o app avisa o aluno no treino e
// sugere um exercício que não precisa dele.
import { useState } from 'react'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices, Stat } from '@/components/PageHead.tsx'
import Pager from '@/components/Pager.tsx'
import DeviceStatusForm from '@/components/DeviceStatusForm.tsx'
import DeviceHistory from '@/components/DeviceHistory.tsx'
import { EQUIPMENT_STATUS } from '@/lib/labels.ts'
import { today } from '@/lib/money.ts'
import { paginate } from '@/lib/student-filter.ts'
import { EMPTY_DEVICE_FILTERS, etaInfo, filterDevices, maintenanceCounts, sinceLabel, type DeviceFilters } from '@/lib/maintenance-view.ts'
import type { DeviceKind, DeviceReport, Equipment } from '@/lib/types.ts'
import FiltersToggle, { activeFilters } from '@/components/FiltersToggle.tsx'

const BADGE: Record<string, string> = { OK: 'badge-ok', MANUTENCAO: 'badge-warn', FORA: 'badge-bad' }
const when = (ms: number) => new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })

export default function Manutencao() {
  const { name } = useGym()
  const gear = useGymData<{ equipment: Equipment[]; kinds: DeviceKind[] }>('/api/academia/equipamentos')
  const notes = useGymData<{ reports: DeviceReport[] }>('/api/academia/equipamentos/avisos')
  const post = useGymPost()
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [filters, setFilters] = useState<DeviceFilters>(EMPTY_DEVICE_FILTERS)
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<{ id: string; mode: 'status' | 'history'; status?: string } | null>(null)
  const [answering, setAnswering] = useState<string | null>(null)
  const [answer, setAnswer] = useState('')

  const devices = gear.data?.equipment ?? []
  const reports = notes.data?.reports ?? []
  const counts = maintenanceCounts(devices, reports)
  const kinds = gear.data?.kinds ?? []
  const kindLabel = (k?: string) => kinds.find(x => x.id === k)?.label || ''
  const usedKinds = kinds.filter(k => devices.some(d => d.kind === k.id))
  const filtered = filterDevices(devices, filters)
  const shown = paginate(filtered, page)
  const day = today()
  const filtering = JSON.stringify(filters) !== JSON.stringify(EMPTY_DEVICE_FILTERS)
  const setFilter = <K extends keyof DeviceFilters>(key: K, value: DeviceFilters[K]) => { setFilters(f => ({ ...f, [key]: value })); setPage(1) }
  const toPage = (p: number) => { setPage(p); document.getElementById('lista-aparelhos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const openReports = reports.filter(r => r.status === 'open')
  const doneReports = reports.filter(r => r.status !== 'open').slice(0, 10)
  const deviceOf = (r: DeviceReport) => devices.find(d => d.id === r.deviceId) || devices.find(d => d.number === r.number) || null

  async function saveStatus(body: { id: string; status: string; note: string; eta: string }) {
    setError(''); setNotice('')
    try {
      await post('/api/academia/equipamentos/situacao', body)
      const d = devices.find(x => x.id === body.id)
      setNotice(`${d?.number ? `Aparelho ${d.number}` : d?.name || 'Aparelho'}: ${EQUIPMENT_STATUS[body.status]}.${body.status !== 'OK' ? ' O app já avisa os alunos e sugere outro exercício.' : ''}`)
      setOpen(null)
      await gear.reload()
    } catch (e) { setError((e as Error).message) }
  }

  async function resolve(r: DeviceReport) {
    setError(''); setNotice('')
    try {
      await post('/api/academia/equipamentos/avisos/resolver', { id: r.id, answer })
      setNotice(`Aviso do aparelho ${r.number} resolvido.`)
      setAnswering(null); setAnswer('')
      await notes.reload()
    } catch (e) { setError((e as Error).message) }
  }

  // Do aviso direto para a situação do aparelho, já em manutenção.
  function stopFromReport(r: DeviceReport) {
    const d = deviceOf(r)
    if (!d) { setError(`Não há aparelho com o número ${r.number} na lista. Confira em Equipamentos.`); return }
    setFilters({ ...EMPTY_DEVICE_FILTERS, query: d.number || d.name }); setPage(1)
    setOpen({ id: d.id, mode: 'status', status: 'MANUTENCAO' })
    setTimeout(() => document.getElementById('lista-aparelhos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
  }

  return (
    <>
      <PageHead eyebrow={name} title="Manutenção" />
      <Notices error={error || gear.error || notes.error} notice={notice} />
      <div className="stats">
        <Stat label="Funcionando" value={gear.data ? counts.ok : '–'} hint={`de ${devices.length} aparelhos`} />
        <Stat label="Em manutenção" value={gear.data ? counts.maintenance : '–'} />
        <Stat label="Fora de uso" value={gear.data ? counts.out : '–'} />
        <Stat label="Avisos dos alunos" value={notes.data ? counts.reports : '–'} hint="em aberto" />
      </div>

      <section className="card" aria-labelledby="avisos" style={{ marginBottom: 20 }}>
        <h2 id="avisos" className="display">Avisos dos alunos</h2>
        <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>O aluno avisa pelo app, no treino, quando um aparelho tem problema.</p>
        {notes.data && openReports.length === 0 && <p className="empty">Nenhum aviso em aberto.</p>}
        <ul className="rows">
          {openReports.map(r => {
            const d = deviceOf(r)
            return (
              <li key={r.id} className="row">
                <div className="grow">
                  <strong>Aparelho {r.number}{r.deviceName ? ` · ${r.deviceName}` : ''}</strong>
                  <div className="sub">“{r.text}”</div>
                  <div className="muted" style={{ fontSize: 12 }}>{r.studentName || 'Aluno'} · {when(r.at)}{d && d.status !== 'OK' ? ` · já está ${EQUIPMENT_STATUS[d.status].toLowerCase()}` : ''}</div>
                  {answering === r.id && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                      <input className="input" style={{ flex: 1, minWidth: 180 }} maxLength={300} placeholder="O que foi feito (opcional)" aria-label="O que foi feito" value={answer} onChange={e => setAnswer(e.target.value)} />
                      <button className="btn btn-sm btn-primary" onClick={() => resolve(r)}>Confirmar</button>
                      <button className="btn btn-sm btn-ghost" onClick={() => { setAnswering(null); setAnswer('') }}>Voltar</button>
                    </div>
                  )}
                </div>
                {answering !== r.id && (
                  <div className="actions">
                    {(!d || d.status === 'OK') && <button className="btn btn-sm" onClick={() => stopFromReport(r)}>Pôr em manutenção</button>}
                    <button className="btn btn-sm" onClick={() => { setAnswering(r.id); setAnswer('') }}>Resolvido</button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        {doneReports.length > 0 && (
          <details style={{ marginTop: 12 }}>
            <summary className="muted" style={{ cursor: 'pointer', fontSize: 13 }}>Resolvidos recentes ({doneReports.length})</summary>
            <ul className="rows">
              {doneReports.map(r => (
                <li key={r.id} className="row">
                  <div className="grow"><strong>Aparelho {r.number}</strong><div className="sub">“{r.text}”{r.answer ? ` → ${r.answer}` : ''}</div><div className="muted" style={{ fontSize: 12 }}>{r.studentName} · resolvido {r.resolvedAt ? when(r.resolvedAt) : ''}</div></div>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="card" aria-label="Aparelhos" id="lista-aparelhos">
        <h2 className="display">Aparelhos</h2>
        <div className="field"><label htmlFor="mt-busca">Buscar</label><input id="mt-busca" className="input" placeholder="Número ou nome do aparelho" value={filters.query} onChange={e => setFilter('query', e.target.value)} /></div>
        <FiltersToggle active={activeFilters(filters, EMPTY_DEVICE_FILTERS)} />
        <div className="form-row">
          <div className="field">
            <label htmlFor="mt-status">Situação</label>
            <select id="mt-status" className="select" value={filters.status} onChange={e => setFilter('status', e.target.value as DeviceFilters['status'])}>
              <option value="">Todas</option>
              <option value="down">Parados (manutenção ou fora de uso)</option>
              {Object.entries(EQUIPMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="mt-kind">Tipo</label>
            <select id="mt-kind" className="select" value={filters.kind} onChange={e => setFilter('kind', e.target.value)}>
              <option value="">Todos</option>
              {usedKinds.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </div>
        </div>
        {filtering && <p className="muted" style={{ fontSize: 13, margin: '12px 0 0' }}>{filtered.length} de {devices.length} aparelhos · <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setFilters(EMPTY_DEVICE_FILTERS); setPage(1) }}>Limpar filtros</button></p>}
        {gear.data && devices.length === 0 && <p className="empty">Nenhum aparelho cadastrado. O gerente cadastra em Equipamentos.</p>}
        {gear.data && devices.length > 0 && filtered.length === 0 && <p className="empty">Nenhum aparelho com esses filtros.</p>}
        <ul className="rows">
          {shown.items.map(d => {
            const eta = d.status !== 'OK' ? etaInfo(d.statusEta, day) : null
            const isOpen = open?.id === d.id
            return (
              <li key={d.id} className="row" style={{ flexWrap: 'wrap' }}>
                <div className="grow">
                  <strong>{d.number ? `${d.number} · ` : ''}{d.name}</strong>
                  <div className="sub">{kindLabel(d.kind) || 'Sem tipo'}{d.status !== 'OK' && sinceLabel(d.statusAt, Date.now()) ? ` · ${sinceLabel(d.statusAt, Date.now())}` : ''}</div>
                  {d.status !== 'OK' && (d.statusNote || eta) && (
                    <div className="muted" style={{ fontSize: 13 }}>
                      {d.statusNote}{d.statusNote && eta ? ' · ' : ''}{eta && <span style={eta.late ? { color: 'var(--bad)' } : undefined}>{eta.label}</span>}
                    </div>
                  )}
                  {d.status !== 'OK' && !d.kind && <div className="muted" style={{ fontSize: 12 }}>Sem tipo: o app não sabe quais exercícios usam este aparelho. O gerente define o tipo em Equipamentos.</div>}
                </div>
                <span className={`badge ${BADGE[d.status] || ''}`}>{EQUIPMENT_STATUS[d.status] || d.status}</span>
                <div className="actions">
                  {d.status !== 'OK' && <button className="btn btn-sm btn-primary" onClick={() => setOpen({ id: d.id, mode: 'status', status: 'OK' })}>Voltou a funcionar</button>}
                  <button className="btn btn-sm" onClick={() => setOpen(isOpen && open?.mode === 'status' ? null : { id: d.id, mode: 'status' })}>{d.status === 'OK' ? 'Mudar situação' : 'Editar'}</button>
                  <button className="btn btn-sm btn-ghost" onClick={() => setOpen(isOpen && open?.mode === 'history' ? null : { id: d.id, mode: 'history' })}>Histórico</button>
                </div>
                {isOpen && open?.mode === 'status' && <DeviceStatusForm key={`${d.id}-${open.status || ''}`} device={d} initial={open.status} onSave={saveStatus} onCancel={() => setOpen(null)} />}
                {isOpen && open?.mode === 'history' && <DeviceHistory deviceId={d.id} />}
              </li>
            )
          })}
        </ul>
        <Pager {...shown} onPage={toPage} noun={['aparelho', 'aparelhos']} />
      </section>
    </>
  )
}
