'use client'
// Alunos da academia: matrícula e mudança de situação. O aluno usa o app com o mesmo e-mail.
import { useState, type FormEvent } from 'react'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices } from '@/components/PageHead.tsx'
import { STUDENT_STATUS, studentActions } from '@/lib/labels.ts'
import type { Plan, Student } from '@/lib/types.ts'
import { isMinorBirth } from '@/lib/minor.ts'
import { formatBRL } from '@/lib/money.ts'
import { MpBar, DebitCell, useDebits } from '@/components/DebitPanel.tsx'

const EMPTY = { name: '', email: '', phone: '', planName: '', birthDate: '', guardianName: '', guardianEmail: '' }
const BADGE: Record<string, string> = { ACTIVE: 'badge-ok', ENROLLED: 'badge-brand', SUSPENDED: 'badge-warn', CANCELLED: 'badge-bad' }

export default function Alunos() {
  const { name } = useGym()
  const { data, error, setError, reload } = useGymData<{ students: Student[] }>('/api/academia/alunos')
  const plans = useGymData<{ plans: Plan[] }>('/api/academia/planos')
  const post = useGymPost()
  const debits = useDebits()
  const [form, setForm] = useState(EMPTY)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [planFor, setPlanFor] = useState<{ id: string; planName: string } | null>(null)

  const minor = isMinorBirth(form.birthDate)
  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  async function enroll(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      await post('/api/academia/alunos', minor ? form : { ...form, guardianName: '', guardianEmail: '' })
      setNotice(`${form.name} matriculado. Fica ativo sozinho quando o primeiro pagamento entrar: cadastre o cartão ou registre o pagamento em Mensalidades.`)
      setForm(EMPTY)
      await reload()
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  async function changeStatus(student: Student, status: string) {
    setError(''); setNotice('')
    if (status === 'CANCELLED') return cancelStudent(student)
    if (status === 'ENROLLED' && !window.confirm(`Rematricular ${student.name}? Fica ativo quando o pagamento do mês entrar. Se ele pagava no cartão, cadastre o cartão de novo.`)) return
    try { await post('/api/academia/alunos/status', { id: student.id, status }); await reload(); await debits.reload() }
    catch (err) { setError((err as Error).message) }
  }

  // Data de nascimento e responsável de quem já está cadastrado.
  async function editGuardian(student: Student) {
    const birthDate = window.prompt(`Data de nascimento de ${student.name} (AAAA-MM-DD). Deixe vazio para tirar.`, student.birthDate || '')
    if (birthDate === null) return
    let guardianName = student.guardian?.name || ''
    let guardianEmail = student.guardian?.email || ''
    if (isMinorBirth(birthDate.trim())) {
      const n = window.prompt('Menor de idade: nome do responsável (mãe, pai ou responsável legal)', guardianName)
      if (n === null) return
      const e = window.prompt('E-mail do responsável', guardianEmail)
      if (e === null) return
      guardianName = n; guardianEmail = e
    }
    setError(''); setNotice('')
    try {
      await post('/api/academia/alunos/responsavel', { id: student.id, birthDate: birthDate.trim(), guardianName, guardianEmail })
      setNotice(`Dados de ${student.name} salvos.`)
      await reload()
    } catch (err) { setError((err as Error).message) }
  }

  // Cancelar a matrícula cancela junto o débito automático no Mercado Pago (o cartão para de ser cobrado).
  async function cancelStudent(student: Student) {
    const sub = debits.byStudent.get(student.id)?.subscription
    const live = !!sub && ['authorized', 'paused', 'pending'].includes(sub.status)
    if (!window.confirm(live ? `Cancelar a matrícula de ${student.name}? O débito automático no cartão também será cancelado no Mercado Pago, e o cartão para de ser cobrado.` : `Cancelar a matrícula de ${student.name}?`)) return
    try {
      const r = await post<{ debitCancelled: boolean }>('/api/academia/alunos/cancelar', { id: student.id })
      setNotice(r.debitCancelled ? `Matrícula de ${student.name} cancelada, e o débito automático também.` : `Matrícula de ${student.name} cancelada.`)
      await reload(); await debits.reload()
    } catch (err) { setError((err as Error).message) }
  }

  // Troca o plano de quem já está matriculado. Com débito automático ligado, o valor muda também no Mercado Pago.
  async function savePlan(student: Student, planName: string) {
    setError(''); setNotice('')
    try {
      const r = await post<{ debitUpdated: boolean }>('/api/academia/alunos/plano', { id: student.id, planName })
      setPlanFor(null)
      setNotice(r.debitUpdated ? `Plano de ${student.name} trocado. O débito automático passa a cobrar o novo valor a partir da próxima cobrança.` : `Plano de ${student.name} salvo.`)
      await reload(); await debits.reload()
    } catch (err) { setError((err as Error).message) }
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
      <MpBar connection={debits.data?.connection} syncing={debits.syncing} onSync={debits.sync} onError={setError} />
      <div className="grid grid-2">
        <section className="card" aria-label="Lista de alunos">
          <div className="field"><label htmlFor="busca">Buscar</label><input id="busca" className="input" placeholder="Nome ou e-mail" value={query} onChange={e => setQuery(e.target.value)} /></div>
          {data && list.length === 0 && <p className="empty">{q ? 'Ninguém com esse nome.' : 'Nenhum aluno ainda. Matricule o primeiro ao lado.'}</p>}
          <ul className="rows">
            {list.map(s => (
              <li key={s.id} className="row">
                <div className="grow"><strong>{s.name}</strong>{s.guardian && <span className="badge badge-warn" style={{ marginLeft: 8 }}>Menor · {s.guardian.name}</span>}<div className="sub">{s.email}{s.planName ? ` · ${s.planName}` : ''}{s.phone ? ` · ${s.phone}` : ''}</div><DebitCell debit={debits.byStudent.get(s.id)} connection={debits.data?.connection} onChanged={debits.reload} onError={setError} onNotice={setNotice} /></div>
                <span className={`badge ${BADGE[s.status] || ''}`} title={s.status === 'ENROLLED' && !s.paidThisMonth ? 'Fica ativo sozinho quando o pagamento do mês entrar' : undefined}>{STUDENT_STATUS[s.status] || s.status}{s.status === 'ENROLLED' && !s.paidThisMonth ? ' · aguardando pagamento' : ''}</span>
                <div className="actions">
                  {studentActions(s.status, s.paidThisMonth).map(([to, label]) => (
                    <button key={to} className={`btn btn-sm ${to === 'CANCELLED' ? 'btn-danger' : ''}`} onClick={() => changeStatus(s, to)}>{label}</button>
                  ))}
                  {s.status !== 'CANCELLED' && <button className="btn btn-sm" onClick={() => setPlanFor(planFor?.id === s.id ? null : { id: s.id, planName: s.planName || '' })}>Plano</button>}
                  <button className="btn btn-sm" onClick={() => newPassword(s)}>Nova senha</button>
                  <button className="btn btn-sm btn-ghost" onClick={() => editGuardian(s)}>Nascimento</button>
                </div>
                {planFor?.id === s.id && (
                  <div className="actions" style={{ width: '100%', display: 'flex', gap: 8, alignItems: 'center' }}>
                    <select className="select" aria-label={`Plano de ${s.name}`} value={planFor.planName} onChange={e => setPlanFor({ id: s.id, planName: e.target.value })} style={{ flex: 1 }}>
                      <option value="">Sem plano</option>
                      {activePlans.map(p => <option key={p.id} value={p.name}>{p.name} · {formatBRL(p.priceCents)}</option>)}
                    </select>
                    <button className="btn btn-sm btn-primary" onClick={() => savePlan(s, planFor.planName)}>Salvar plano</button>
                  </div>
                )}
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
              <label htmlFor="a-birth">Data de nascimento (opcional)</label>
              <input id="a-birth" className="input" type="date" value={form.birthDate} onChange={set('birthDate')} />
              <p className="muted" style={{ marginTop: 4, fontSize: 13 }}>Serve só para saber se é menor de idade. Menor precisa de um responsável, que aceita o contrato no app.</p>
            </div>
            {minor && (
              <>
                <div className="field"><label htmlFor="a-gname">Nome do responsável</label><input id="a-gname" className="input" required maxLength={80} value={form.guardianName} onChange={set('guardianName')} /></div>
                <div className="field"><label htmlFor="a-gemail">E-mail do responsável</label><input id="a-gemail" className="input" type="email" required maxLength={120} value={form.guardianEmail} onChange={set('guardianEmail')} /></div>
              </>
            )}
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
