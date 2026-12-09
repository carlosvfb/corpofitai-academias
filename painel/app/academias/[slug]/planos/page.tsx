'use client'
// Planos da academia. A recepção vê; só o gerente (ou o admin) cria e ativa ou pausa.
import { useState, type FormEvent } from 'react'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices } from '@/components/PageHead.tsx'
import { canManage } from '@/lib/labels.ts'
import { formatBRL, reaisToCents } from '@/lib/money.ts'
import type { Plan } from '@/lib/types.ts'

export default function Planos() {
  const { name, role } = useGym()
  const manager = canManage(role)
  const { data, error, setError, reload } = useGymData<{ plans: Plan[] }>('/api/academia/planos')
  const post = useGymPost()
  const [planName, setPlanName] = useState('')
  const [price, setPrice] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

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
        <section className="card" aria-label="Lista de planos">
          {data?.plans.length === 0 && <p className="empty">Nenhum plano cadastrado.</p>}
          <ul className="rows">
            {data?.plans.map(p => (
              <li key={p.id} className="row">
                <div className="grow"><strong>{p.name}</strong><div className="sub">{formatBRL(p.priceCents)} por mês</div></div>
                <span className={`badge ${p.active ? 'badge-ok' : ''}`}>{p.active ? 'Ativo' : 'Pausado'}</span>
                {manager && <button className="btn btn-sm" onClick={() => toggle(p)}>{p.active ? 'Pausar' : 'Ativar'}</button>}
              </li>
            ))}
          </ul>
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
