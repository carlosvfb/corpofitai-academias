// Área da academia: mensalidades. A academia anota o que recebeu (dinheiro, Pix, maquininha,
// transferência ou outro). O sistema não cobra nem guarda número de cartão.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Button } from '../components/ui.jsx'

export const METHOD_LABEL = {
  DINHEIRO: 'Dinheiro', PIX: 'Pix', CARTAO_MAQUININHA: 'Maquininha', TRANSFERENCIA: 'Transferência', OUTRO: 'Outro'
}

export function currentPeriod(now = new Date()) {
  return now.toISOString().slice(0, 7)
}

// Valor digitado em reais ("89,90" ou "89.90") vira centavos inteiros.
export function reaisToCents(text) {
  const raw = String(text).trim()
  // Com vírgula, o ponto é separador de milhar ("1.234,56"); sem vírgula, o ponto é decimal ("89.90").
  const normal = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw
  const n = Number(normal)
  return raw !== '' && Number.isFinite(n) ? Math.round(n * 100) : NaN
}

export function paymentFormPayload(form) {
  return {
    studentId: form.studentId,
    amountCents: reaisToCents(form.amount),
    method: form.method,
    period: form.period,
    paidOn: form.paidOn
  }
}

export default function AcademiaMensalidades() {
  const { slug } = useParams()
  const [period, setPeriod] = useState(currentPeriod())
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ studentId: '', amount: '', method: 'PIX', period: currentPeriod(), paidOn: new Date().toISOString().slice(0, 10) })
  const query = '?gym=' + encodeURIComponent(slug)

  const load = () => api('/api/academia/mensalidades' + query + '&period=' + encodeURIComponent(period))
    .then(r => setRows(r.status)).catch(e => setError(e.message))
  useEffect(() => { load() }, [slug, period])

  const set = key => e => setForm({ ...form, [key]: e.target.value })

  async function register(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await api('/api/academia/mensalidades' + query, { method: 'POST', body: JSON.stringify(paymentFormPayload(form)) })
      setForm({ ...form, amount: '' })
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const open = (rows || []).filter(r => !r.paid)

  return (
    <div className="academia-mensalidades">
      <h1>Mensalidades</h1>
      {error && <p role="alert" className="error">{error}</p>}

      <label>Mês <input type="month" value={period} onChange={e => setPeriod(e.target.value)} /></label>

      <section aria-label="Situação no mês">
        {rows === null && !error && <p>Carregando…</p>}
        <p>{open.length} em aberto de {rows?.length ?? 0} alunos ativos</p>
        <ul className="payment-list">
          {rows?.map(r => (
            <li key={r.studentId} className="payment-card">
              <strong>{r.name}</strong>
              <span className="status">{r.paid ? `Pago · ${METHOD_LABEL[r.payment.method]}` : 'Em aberto'}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="registrar-pagamento">
        <h2 id="registrar-pagamento">Registrar pagamento</h2>
        <form onSubmit={register}>
          <label>Aluno
            <select required value={form.studentId} onChange={set('studentId')}>
              <option value="">Escolha…</option>
              {open.map(r => <option key={r.studentId} value={r.studentId}>{r.name}</option>)}
            </select>
          </label>
          <label>Valor (R$) <input required inputMode="decimal" value={form.amount} onChange={set('amount')} /></label>
          <label>Forma
            <select value={form.method} onChange={set('method')}>
              {Object.entries(METHOD_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label>Mês <input required type="month" value={form.period} onChange={set('period')} /></label>
          <label>Data do pagamento <input required type="date" value={form.paidOn} onChange={set('paidOn')} /></label>
          <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Registrar'}</Button>
        </form>
      </section>
    </div>
  )
}
