'use client'
// Alunos da academia: matrícula e mudança de situação. O aluno usa o app com o mesmo e-mail.
import { useState, type FormEvent } from 'react'
import CpfField from '@/components/CpfField.tsx'
import AddressFields, { EMPTY_ADDRESS } from '@/components/AddressFields.tsx'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices } from '@/components/PageHead.tsx'
import { STUDENT_STATUS, studentActions } from '@/lib/labels.ts'
import Pager from '@/components/Pager.tsx'
import { EMPTY_FILTERS, filterStudents, paginate, type Filters } from '@/lib/student-filter.ts'
import type { Plan, Student } from '@/lib/types.ts'
import { isMinorBirth } from '@/lib/minor.ts'
import { MpBar, DebitCell, useDebits } from '@/components/DebitPanel.tsx'
import StudentEditor from '@/components/StudentEditor.tsx'
import FiltersToggle, { activeFilters } from '@/components/FiltersToggle.tsx'

const EMPTY = { ...EMPTY_ADDRESS, name: '', email: '', cpf: '', phone: '', planName: '', birthDate: '', guardianName: '', guardianEmail: '' }
const BADGE: Record<string, string> = { ACTIVE: 'badge-ok', ENROLLED: 'badge-brand', SUSPENDED: 'badge-warn', CANCELLED: 'badge-bad' }

export default function Alunos() {
  const { name } = useGym()
  const { data, error, setError, reload } = useGymData<{ students: Student[] }>('/api/academia/alunos')
  const plans = useGymData<{ plans: Plan[] }>('/api/academia/planos')
  const post = useGymPost()
  const debits = useDebits()
  const [form, setForm] = useState(EMPTY)
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)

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

  const all = data?.students ?? []
  const list = filterStudents(all, filters, id => debits.byStudent.get(id)?.subscription?.status || '')
  const shown = paginate(list, page)
  const filtering = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS)
  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => { setFilters(f => ({ ...f, [key]: value })); setPage(1) }
  const toPage = (p: number) => { setPage(p); document.getElementById('lista-alunos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const planNames = [...new Set(all.map(s => s.planName).filter((n): n is string => !!n))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const activePlans = plans.data?.plans.filter(p => p.active) ?? []

  return (
    <>
      <PageHead eyebrow={name} title="Alunos" />
      <Notices error={error} notice={notice} />
      <MpBar connection={debits.data?.connection} syncing={debits.syncing} onSync={debits.sync} onError={setError} />
      <div className="grid grid-2">
        <section className="card" aria-label="Lista de alunos" id="lista-alunos">
          <div className="field"><label htmlFor="busca">Buscar</label><input id="busca" className="input" placeholder="Nome, e-mail, CPF ou telefone" value={filters.query} onChange={e => setFilter('query', e.target.value)} /></div>
          <FiltersToggle active={activeFilters(filters, EMPTY_FILTERS)} />
          <div className="form-row">
            <div className="field">
              <label htmlFor="f-status">Situação</label>
              <select id="f-status" className="select" value={filters.status} onChange={e => setFilter('status', e.target.value as Filters['status'])}>
                <option value="">Todas</option>
                <option value="current">Todos menos cancelados</option>
                {Object.entries(STUDENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-pay">Mês atual</label>
              <select id="f-pay" className="select" value={filters.payment} onChange={e => setFilter('payment', e.target.value as Filters['payment'])}>
                <option value="">Pago ou em aberto</option>
                <option value="paid">Pago</option>
                <option value="open">Em aberto</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-plan">Plano</label>
              <select id="f-plan" className="select" value={filters.plan} onChange={e => setFilter('plan', e.target.value)}>
                <option value="">Todos</option>
                {planNames.map(n => <option key={n} value={n}>{n}</option>)}
                <option value="__none">Sem plano</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-debit">Cartão</label>
              <select id="f-debit" className="select" value={filters.debit} onChange={e => setFilter('debit', e.target.value as Filters['debit'])}>
                <option value="">Todos</option>
                <option value="authorized">Débito ativo</option>
                <option value="pending">Cartão não cadastrado</option>
                <option value="paused">Débito pausado</option>
                <option value="cancelled">Débito cancelado</option>
                <option value="none">Sem débito</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-sort">Ordem</label>
              <select id="f-sort" className="select" value={filters.sort} onChange={e => setFilter('sort', e.target.value as Filters['sort'])}>
                <option value="name">Nome (A a Z)</option>
                <option value="recent">Matrícula mais recente</option>
              </select>
            </div>
          </div>
          {filtering && <p className="muted" style={{ fontSize: 13, margin: '12px 0 0' }}>{list.length} de {all.length} alunos · <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setFilters(EMPTY_FILTERS); setPage(1) }}>Limpar filtros</button></p>}
          {data && list.length === 0 && <p className="empty">{all.length ? 'Nenhum aluno com esses filtros.' : 'Nenhum aluno ainda. Matricule o primeiro ao lado.'}</p>}
          <ul className="rows">
            {shown.items.map(s => (
              <li key={s.id} className="row">
                <div className="grow"><strong>{s.name}</strong>{s.guardian && <span className="badge badge-warn" style={{ marginLeft: 8 }}>Menor · {s.guardian.name}</span>}<div className="sub">{s.email}{s.planName ? ` · ${s.planName}` : ''}{s.phone ? ` · ${s.phone}` : ''}</div><DebitCell debit={debits.byStudent.get(s.id)} connection={debits.data?.connection} onChanged={debits.reload} onError={setError} onNotice={setNotice} /></div>
                <span className={`badge ${BADGE[s.status] || ''}`} title={s.status === 'ENROLLED' && !s.paidThisMonth ? 'Fica ativo sozinho quando o pagamento do mês entrar' : undefined}>{STUDENT_STATUS[s.status] || s.status}{s.status === 'ENROLLED' && !s.paidThisMonth ? ' · aguardando pagamento' : ''}</span>
                <div className="actions">
                  {studentActions(s.status, s.paidThisMonth).map(([to, label]) => (
                    <button key={to} className={`btn btn-sm ${to === 'CANCELLED' ? 'btn-danger' : ''}`} onClick={() => changeStatus(s, to)}>{label}</button>
                  ))}
                  <button className="btn btn-sm" onClick={() => setEditing(editing === s.id ? null : s.id)}>Editar</button>
                  <button className="btn btn-sm" onClick={() => newPassword(s)}>Nova senha</button>
                </div>
                {editing === s.id && <StudentEditor student={s} plans={activePlans} post={post} onCancel={() => setEditing(null)} onDone={async msg => { setEditing(null); setError(''); setNotice(msg); await reload(); await debits.reload() }} />}
              </li>
            ))}
          </ul>
          <Pager {...shown} onPage={toPage} />
        </section>
        <section className="card" aria-labelledby="matricular">
          <h2 id="matricular" className="display">Matricular</h2>
          <form onSubmit={enroll}>
            <div className="field"><label htmlFor="a-name">Nome</label><input id="a-name" className="input" required maxLength={80} value={form.name} onChange={set('name')} /></div>
            <CpfField id="a-cpf" value={form.cpf} onChange={v => setForm(f => ({ ...f, cpf: v }))} />
            <div className="field"><label htmlFor="a-email">E-mail (o mesmo do app)</label><input id="a-email" className="input" type="email" required maxLength={120} value={form.email} onChange={set('email')} /></div>
            <div className="field"><label htmlFor="a-phone">Telefone</label><input id="a-phone" className="input" maxLength={30} value={form.phone} onChange={set('phone')} /></div>
            <AddressFields prefix="a" value={form} onChange={v => setForm(f => ({ ...f, ...v }))} />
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
