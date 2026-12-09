// Área da academia: planos (modalidades e preços). Qualquer membro da equipe vê; só o gerente
// cria e ativa/desativa. As regras ficam no servidor (api/gyms/plans.js).
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Button } from '../components/ui.jsx'

export function formatBRL(cents) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// Valor digitado em reais ("89,90" ou "89.90") vira centavos inteiros.
export function reaisToCents(text) {
  const raw = String(text).trim()
  const normal = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw
  const n = Number(normal)
  return raw !== '' && Number.isFinite(n) ? Math.round(n * 100) : NaN
}

export function planFormPayload(form) {
  return { name: form.name.trim(), priceCents: reaisToCents(form.price) }
}

export default function AcademiaPlanos() {
  const { slug } = useParams()
  const [plans, setPlans] = useState(null)
  const [form, setForm] = useState({ name: '', price: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const query = '?gym=' + encodeURIComponent(slug)

  const load = () => api('/api/academia/planos' + query).then(r => setPlans(r.plans)).catch(e => setError(e.message))
  useEffect(() => { load() }, [slug])

  async function create(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await api('/api/academia/planos' + query, { method: 'POST', body: JSON.stringify(planFormPayload(form)) })
      setForm({ name: '', price: '' })
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function toggle(plan) {
    setError('')
    try {
      await api('/api/academia/planos/ativar' + query, { method: 'POST', body: JSON.stringify({ id: plan.id, active: !plan.active }) })
      await load()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="academia-planos">
      <h1>Planos</h1>
      {error && <p role="alert" className="error">{error}</p>}

      <section aria-label="Planos da academia">
        {plans === null && !error && <p>Carregando…</p>}
        {plans?.length === 0 && <p>Nenhum plano cadastrado ainda.</p>}
        <ul className="plan-list">
          {plans?.map(p => (
            <li key={p.id} className="plan-card">
              <strong>{p.name}</strong>
              <span>{formatBRL(p.priceCents)}</span>
              <span className="status">{p.active ? 'Ativo' : 'Desativado'}</span>
              <Button onClick={() => toggle(p)}>{p.active ? 'Desativar' : 'Reativar'}</Button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="novo-plano">
        <h2 id="novo-plano">Novo plano</h2>
        <form onSubmit={create}>
          <label>Nome <input required minLength={2} maxLength={60} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
          <label>Valor mensal (R$) <input required inputMode="decimal" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></label>
          <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Criar plano'}</Button>
        </form>
      </section>
    </div>
  )
}
