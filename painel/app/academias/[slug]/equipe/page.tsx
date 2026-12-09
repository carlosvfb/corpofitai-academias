'use client'
// Equipe da academia. O gerente adiciona e remove a recepção; o admin também mexe nos gerentes.
// A pessoa precisa já ter uma conta (a mesma do app) com o e-mail informado.
import { useState, type FormEvent } from 'react'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices } from '@/components/PageHead.tsx'
import { ROLE, canManage } from '@/lib/labels.ts'
import type { StaffRow } from '@/lib/types.ts'

export default function Equipe() {
  const { name, role } = useGym()
  const manager = canManage(role)
  const isAdmin = role === 'admin'
  const { data, error, setError, reload } = useGymData<{ staff: StaffRow[] }>('/api/academia/equipe')
  const post = useGymPost()
  const [email, setEmail] = useState('')
  const [newRole, setNewRole] = useState('reception')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const canRemove = (row: StaffRow) => isAdmin || (role === 'manager' && row.role === 'reception')

  async function add(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const r = await post<{ staff: StaffRow }>('/api/academia/equipe', { email, role: newRole })
      setNotice(`${r.staff.name} agora é ${ROLE[r.staff.role] || r.staff.role}.`)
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

  return (
    <>
      <PageHead eyebrow={name} title="Equipe" />
      <Notices error={error} notice={notice} />
      <div className={manager ? 'grid grid-2' : 'grid'}>
        <section className="card" aria-label="Pessoas da equipe">
          {data?.staff.length === 0 && <p className="empty">Ninguém na equipe ainda.</p>}
          <ul className="rows">
            {data?.staff.map(row => (
              <li key={row.userId} className="row">
                <div className="grow"><strong>{row.name}</strong></div>
                <span className={`badge ${row.role === 'manager' ? 'badge-brand' : ''}`}>{ROLE[row.role] || row.role}</span>
                {canRemove(row) && <button className="btn btn-sm btn-danger" onClick={() => remove(row)}>Remover</button>}
              </li>
            ))}
          </ul>
        </section>
        {manager && (
          <section className="card" aria-labelledby="adicionar">
            <h2 id="adicionar" className="display">Adicionar</h2>
            <form onSubmit={add}>
              <div className="field"><label htmlFor="s-email">E-mail da conta</label><input id="s-email" className="input" type="email" required maxLength={120} value={email} onChange={e => setEmail(e.target.value)} /></div>
              <div className="field">
                <label htmlFor="s-role">Função</label>
                <select id="s-role" className="select" value={newRole} onChange={e => setNewRole(e.target.value)}>
                  <option value="reception">Recepção</option>
                  {isAdmin && <option value="manager">Gerente</option>}
                </select>
              </div>
              <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Salvando…' : 'Adicionar à equipe'}</button>
            </form>
          </section>
        )}
      </div>
    </>
  )
}
