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

const ROLE_HINT: Record<string, string> = {
  reception: 'Entra pelo painel (Primeiro acesso em /login/academias): cadastra alunos e o cartão da mensalidade, troca planos, acompanha as mensalidades e libera a catraca. Não registra pagamento à mão nem ativa aluno.',
  professor: 'Trabalha pelo app: vê todos os alunos da academia, monta e edita os treinos e as rotinas de cada um, com a biblioteca de exercícios. Não entra no painel e não é cadastrado como aluno.',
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

  const canRemove = (r: string) => isAdmin || (role === 'manager' && (r === 'reception' || r === 'professor'))
  const invites = data?.invites || []
  const empty = data && data.staff.length === 0 && invites.length === 0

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
        <section className="card" aria-label="Pessoas da equipe">
          {empty && <p className="empty">Ninguém na equipe ainda.</p>}
          <ul className="rows">
            {data?.staff.map(row => (
              <li key={row.userId} className="row">
                <div className="grow"><strong>{row.name}</strong></div>
                <span className={`badge ${row.role === 'manager' ? 'badge-brand' : ''}`}>{ROLE[row.role] || row.role}</span>
                {canRemove(row.role) && <button className="btn btn-sm btn-danger" onClick={() => remove(row)}>Remover</button>}
              </li>
            ))}
            {invites.map(inv => (
              <li key={inv.email} className="row">
                <div className="grow"><strong>{inv.email}</strong><div className="muted small">{pendingInviteLine(inv.role)}</div></div>
                <span className="badge">{ROLE[inv.role] || inv.role}</span>
                {canRemove(inv.role) && <button className="btn btn-sm btn-danger" onClick={() => cancelInvite(inv)}>Cancelar</button>}
              </li>
            ))}
          </ul>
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
                  {isAdmin && <option value="manager">Gerente</option>}
                </select>
                <p className="hint">{ROLE_HINT[newRole]}</p>
              </div>
              <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Salvando…' : 'Adicionar à equipe'}</button>
              <p className="hint">Se a pessoa ainda não tem conta, fica um convite: recepção e gerente fazem o primeiro acesso no painel (/login/academias), o professor no app da academia, sempre com esse e-mail.</p>
            </form>
          </section>
        )}
      </div>
    </>
  )
}
