'use client'
// Alunos da academia: matrícula e mudança de situação. O aluno usa o app com o mesmo e-mail.
import { useState, type FormEvent } from 'react'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices } from '@/components/PageHead.tsx'
import { STUDENT_STATUS, studentActions } from '@/lib/labels.ts'
import type { Plan, Student } from '@/lib/types.ts'

const EMPTY = { name: '', email: '', phone: '', planName: '' }
const BADGE: Record<string, string> = { ACTIVE: 'badge-ok', ENROLLED: 'badge-brand', SUSPENDED: 'badge-warn', CANCELLED: 'badge-bad' }

export default function Alunos() {
  const { name } = useGym()
  const { data, error, setError, reload } = useGymData<{ students: Student[] }>('/api/academia/alunos')
  const plans = useGymData<{ plans: Plan[] }>('/api/academia/planos')
  const post = useGymPost()
  const [form, setForm] = useState(EMPTY)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  async function enroll(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      await post('/api/academia/alunos', form)
      setNotice(`${form.name} matriculado. Ative a matrícula quando o primeiro pagamento entrar.`)
      setForm(EMPTY)
      await reload()
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  async function changeStatus(student: Student, status: string) {
    setError(''); setNotice('')
    try { await post('/api/academia/alunos/status', { id: student.id, status }); await reload() }
    catch (err) { setError((err as Error).message) }
  }

  // Um código de nova senha (só o gerente): o aluno entra no app com o e-mail, o código e a senha nova.
  async function newPassword(student: Student) {
    if (!window.confirm(`Gerar uma nova senha para ${student.name}? A senha atual para de funcionar e o app dele sai da conta até ele usar o código.`)) return
    setError(''); setNotice('')
    try {
      const r = await post<{ code: string; expires: number }>('/api/academia/alunos/senha', { studentId: student.id })
      const until = new Date(r.expires).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
      setNotice(`Código para ${student.name}: ${r.code} (vale até ${until}). No app, o aluno toca em "Esqueci a senha", digita o e-mail ${student.email}, este código e a senha nova.`)
    } catch (err) { setError((err as Error).message) }
  }

  const q = query.trim().toLowerCase()
  const list = (data?.students ?? [])
    .filter(s => !q || s.name.toLowerCase().includes(q) || s.email.includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const activePlans = plans.data?.plans.filter(p => p.active) ?? []

  return (
    <>
      <PageHead eyebrow={name} title="Alunos" />
      <Notices error={error} notice={notice} />
      <div className="grid grid-2">
        <section className="card" aria-label="Lista de alunos">
          <div className="field"><label htmlFor="busca">Buscar</label><input id="busca" className="input" placeholder="Nome ou e-mail" value={query} onChange={e => setQuery(e.target.value)} /></div>
          {data && list.length === 0 && <p className="empty">{q ? 'Ninguém com esse nome.' : 'Nenhum aluno ainda. Matricule o primeiro ao lado.'}</p>}
          <ul className="rows">
            {list.map(s => (
              <li key={s.id} className="row">
                <div className="grow"><strong>{s.name}</strong><div className="sub">{s.email}{s.planName ? ` · ${s.planName}` : ''}{s.phone ? ` · ${s.phone}` : ''}</div></div>
                <span className={`badge ${BADGE[s.status] || ''}`}>{STUDENT_STATUS[s.status] || s.status}</span>
                <div className="actions">
                  {studentActions(s.status).map(([to, label]) => (
                    <button key={to} className={`btn btn-sm ${to === 'CANCELLED' ? 'btn-danger' : ''}`} onClick={() => changeStatus(s, to)}>{label}</button>
                  ))}
                  <button className="btn btn-sm" onClick={() => newPassword(s)}>Nova senha</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="card" aria-labelledby="matricular">
          <h2 id="matricular" className="display">Matricular</h2>
          <form onSubmit={enroll}>
            <div className="field"><label htmlFor="a-name">Nome</label><input id="a-name" className="input" required maxLength={80} value={form.name} onChange={set('name')} /></div>
            <div className="field"><label htmlFor="a-email">E-mail (o mesmo do app)</label><input id="a-email" className="input" type="email" required maxLength={120} value={form.email} onChange={set('email')} /></div>
            <div className="field"><label htmlFor="a-phone">Telefone</label><input id="a-phone" className="input" maxLength={30} value={form.phone} onChange={set('phone')} /></div>
            <div className="field">
              <label htmlFor="a-plan">Plano</label>
              <select id="a-plan" className="select" value={form.planName} onChange={set('planName')}>
                <option value="">Sem plano</option>
                {activePlans.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
              </select>
            </div>
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Salvando…' : 'Matricular aluno'}</button>
          </form>
        </section>
      </div>
    </>
  )
}
