'use client'
// Mensalidades: quem pagou o mês e o registro de pagamentos recebidos no balcão.
// Nada de cartão no sistema: só o registro do que foi recebido.
import { useState, type FormEvent } from 'react'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices, Stat } from '@/components/PageHead.tsx'
import { currentPeriod, formatBRL, reaisToCents, today } from '@/lib/money.ts'
import { PAYMENT_METHOD, PAYMENT_METHOD_LABEL } from '@/lib/labels.ts'
import type { Payment, PeriodRow } from '@/lib/types.ts'

export default function Mensalidades() {
  const { name, role } = useGym()
  // Pagamento à mão libera a catraca: só o gerente registra (a API confere de novo).
  const canRegister = role === 'manager' || role === 'admin'
  const [period, setPeriod] = useState(currentPeriod())
  const { data, error, setError, reload } = useGymData<{ payments: Payment[]; status: PeriodRow[] }>('/api/academia/mensalidades', `&period=${period}`)
  const post = useGymPost()
  const [studentId, setStudentId] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('PIX')
  const [paidOn, setPaidOn] = useState(today())
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const rows = data?.status ?? []
  const open = rows.filter(r => !r.paid)
  const received = (data?.payments ?? []).reduce((sum, p) => sum + p.amountCents, 0)

  async function register(e: FormEvent) {
    e.preventDefault()
    setError(''); setNotice('')
    const amountCents = reaisToCents(amount)
    if (!Number.isFinite(amountCents) || amountCents <= 0) return setError('Informe o valor em reais, por exemplo 99,90.')
    setBusy(true)
    try {
      await post('/api/academia/mensalidades', { studentId, amountCents, method, period, paidOn })
      const who = rows.find(r => r.studentId === studentId)?.name || 'Aluno'
      setNotice(`${who}: ${formatBRL(amountCents)} registrado em ${period}.`)
      setStudentId(''); setAmount('')
      await reload()
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <>
      <PageHead eyebrow={name} title="Mensalidades">
        <div className="field" style={{ margin: 0 }}>
          <label htmlFor="periodo">Mês</label>
          <input id="periodo" className="input" type="month" value={period} onChange={e => e.target.value && setPeriod(e.target.value)} />
        </div>
      </PageHead>
      <Notices error={error} notice={notice} />
      <div className="stats">
        <Stat label="Pagos" value={data ? rows.length - open.length : '–'} hint={`de ${rows.length} alunos`} />
        <Stat label="Em aberto" value={data ? open.length : '–'} />
        <Stat label="Recebido" value={data ? formatBRL(received) : '–'} hint={period} small />
      </div>
      <div className="grid grid-2">
        <section className="card" aria-label="Situação do mês">
          <h2 className="display">Situação de {period}</h2>
          {data && rows.length === 0 && <p className="empty">Nenhum aluno matriculado.</p>}
          <ul className="rows">
            {rows.map(r => (
              <li key={r.studentId} className="row">
                <div className="grow">
                  <strong>{r.name}</strong>
                  {r.payment && <div className="sub">{formatBRL(r.payment.amountCents)} · {PAYMENT_METHOD_LABEL[r.payment.method] || r.payment.method} · {r.payment.paidOn}</div>}
                </div>
                {r.paid
                  ? <span className="badge badge-ok">Pago</span>
                  : canRegister
                    ? <button className="btn btn-sm" onClick={() => setStudentId(r.studentId)}>Registrar</button>
                    : <span className="badge badge-warn">Em aberto</span>}
              </li>
            ))}
          </ul>
        </section>
        <section className="card" aria-labelledby="registrar">
          <h2 id="registrar" className="display">Registrar pagamento</h2>
          {!canRegister && <p className="muted">Só o gerente registra pagamento à mão (dinheiro, Pix, maquininha). A mensalidade no cartão entra sozinha pelo Mercado Pago: cadastre o cartão do aluno em Alunos.</p>}
          {canRegister && <form onSubmit={register}>
            <div className="field">
              <label htmlFor="m-aluno">Aluno</label>
              <select id="m-aluno" className="select" required value={studentId} onChange={e => setStudentId(e.target.value)}>
                <option value="">Escolha o aluno</option>
                {open.map(r => <option key={r.studentId} value={r.studentId}>{r.name}</option>)}
              </select>
            </div>
            <div className="form-row">
              <div className="field"><label htmlFor="m-valor">Valor (R$)</label><input id="m-valor" className="input" inputMode="decimal" placeholder="99,90" required value={amount} onChange={e => setAmount(e.target.value)} /></div>
              <div className="field">
                <label htmlFor="m-forma">Forma</label>
                <select id="m-forma" className="select" value={method} onChange={e => setMethod(e.target.value)}>
                  {Object.entries(PAYMENT_METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>
            <div className="field" style={{ marginTop: 16 }}><label htmlFor="m-data">Pago em</label><input id="m-data" className="input" type="date" required value={paidOn} onChange={e => setPaidOn(e.target.value)} /></div>
            <p className="muted" style={{ fontSize: 13 }}>Pagamento do mês atual deixa o aluno matriculado ativo.</p>
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Salvando…' : 'Registrar pagamento'}</button>
          </form>}
        </section>
      </div>
    </>
  )
}
