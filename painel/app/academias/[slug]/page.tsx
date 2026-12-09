'use client'
// Visão geral da academia: números do dia e do mês, últimas entradas e quem está em aberto.
import Link from 'next/link'
import { useGym, useGymData } from '@/components/GymContext.tsx'
import PageHead, { Notices, Stat } from '@/components/PageHead.tsx'
import { currentPeriod, formatBRL, today } from '@/lib/money.ts'
import { ENTRY_REASON } from '@/lib/labels.ts'
import type { Entry, Equipment, Payment, PeriodRow, Student } from '@/lib/types.ts'

export default function VisaoGeral() {
  const { slug, name } = useGym()
  const period = currentPeriod()
  const students = useGymData<{ students: Student[] }>('/api/academia/alunos')
  const fees = useGymData<{ payments: Payment[]; status: PeriodRow[] }>('/api/academia/mensalidades', `&period=${period}`)
  const gate = useGymData<{ entries: Entry[] }>('/api/academia/catraca')
  const gear = useGymData<{ equipment: Equipment[] }>('/api/academia/equipamentos')

  const active = students.data?.students.filter(s => s.status === 'ACTIVE').length
  const open = fees.data?.status.filter(r => !r.paid) ?? []
  const received = fees.data?.payments.reduce((sum, p) => sum + p.amountCents, 0)
  const day = today()
  const entriesToday = gate.data?.entries.filter(e => e.allowed && new Date(e.at).toISOString().slice(0, 10) === day).length
  const down = gear.data?.equipment.filter(e => e.status !== 'OK').length
  const error = students.error || fees.error || gate.error || gear.error
  const base = `/academias/${slug}`

  return (
    <>
      <PageHead eyebrow={name} title="Visão geral" />
      <Notices error={error} />
      <div className="stats">
        <Stat label="Alunos ativos" value={active ?? '–'} hint={`${students.data?.students.length ?? '–'} cadastrados`} />
        <Stat label="Recebido no mês" value={received === undefined ? '–' : formatBRL(received)} hint={period} small />
        <Stat label="Em aberto" value={fees.data ? open.length : '–'} hint="mensalidades do mês" />
        <Stat label="Entradas hoje" value={entriesToday ?? '–'} hint={down ? `${down} aparelho(s) parado(s)` : 'aparelhos em ordem'} />
      </div>
      <div className="grid grid-2">
        <section className="card">
          <h2 className="display">Últimas entradas</h2>
          {gate.data?.entries.length === 0 && <p className="empty">Nenhuma entrada registrada ainda.</p>}
          <ul className="rows">
            {gate.data?.entries.slice(0, 8).map(e => (
              <li key={e.id} className="row">
                <div className="grow"><strong>{e.name || 'Aluno não encontrado'}</strong><div className="sub">{new Date(e.at).toLocaleString('pt-BR')}</div></div>
                <span className={`badge ${e.allowed ? 'badge-ok' : 'badge-bad'}`}>{ENTRY_REASON[e.reason] || e.reason}</span>
              </li>
            ))}
          </ul>
          <Link className="switch muted" href={`${base}/catraca`}>Abrir a catraca →</Link>
        </section>
        <section className="card">
          <h2 className="display">Em aberto em {period}</h2>
          {fees.data && open.length === 0 && <p className="empty">Todo mundo em dia.</p>}
          <ul className="rows">
            {open.slice(0, 8).map(r => (
              <li key={r.studentId} className="row"><div className="grow"><strong>{r.name}</strong></div><span className="badge badge-warn">Em aberto</span></li>
            ))}
          </ul>
          <Link className="switch muted" href={`${base}/mensalidades`}>Registrar pagamentos →</Link>
        </section>
      </div>
    </>
  )
}
