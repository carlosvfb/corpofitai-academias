// Área da academia: alunos (matrícula e situação). A equipe da academia e os admins do servidor
// acessam; as rotas em api/gyms/academy-routes.js fazem a verificação de verdade.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Button } from '../components/ui.jsx'

export const STUDENT_LABEL = { ENROLLED: 'Matriculado', ACTIVE: 'Ativo', SUSPENDED: 'Suspenso', CANCELLED: 'Cancelado' }
const EMPTY = { name: '', email: '', phone: '', planName: '' }

export function studentFormPayload(form) {
  return { name: form.name, email: form.email, phone: form.phone, planName: form.planName }
}

// Ações que a tela oferece para cada situação. Sem ação para o cancelado.
export function nextStatuses(status) {
  if (status === 'CANCELLED') return []
  if (status === 'SUSPENDED') return [['ACTIVE', 'Reativar'], ['CANCELLED', 'Cancelar']]
  if (status === 'ENROLLED') return [['ACTIVE', 'Ativar'], ['CANCELLED', 'Cancelar']]
  return [['SUSPENDED', 'Suspender'], ['CANCELLED', 'Cancelar']]
}

export default function AcademiaAlunos() {
  const { slug } = useParams()
  const [students, setStudents] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const query = '?gym=' + encodeURIComponent(slug)

  const load = () => api('/api/academia/alunos' + query).then(r => setStudents(r.students)).catch(e => setError(e.message))
  useEffect(() => { load() }, [slug])

  const set = key => e => setForm({ ...form, [key]: e.target.value })

  async function enrol(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await api('/api/academia/alunos' + query, { method: 'POST', body: JSON.stringify(studentFormPayload(form)) })
      setForm(EMPTY)
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function changeStatus(student, status) {
    setError('')
    try {
      await api('/api/academia/alunos/status' + query, { method: 'POST', body: JSON.stringify({ id: student.id, status }) })
      await load()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="academia-alunos">
      <h1>Alunos</h1>
      {error && <p role="alert" className="error">{error}</p>}

      <section aria-label="Alunos cadastrados">
        {students === null && !error && <p>Carregando…</p>}
        {students?.length === 0 && <p>Nenhum aluno matriculado ainda.</p>}
        <ul className="student-list">
          {students?.map(s => (
            <li key={s.id} className="student-card">
              <div>
                <strong>{s.name}</strong>
                <div className="sub">{s.email}{s.planName ? ' · ' + s.planName : ''}</div>
              </div>
              <span className="status">{STUDENT_LABEL[s.status]}</span>
              {nextStatuses(s.status).map(([value, label]) => (
                <Button key={value} onClick={() => changeStatus(s, value)}>{label}</Button>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="nova-matricula">
        <h2 id="nova-matricula">Nova matrícula</h2>
        <form onSubmit={enrol}>
          <label>Nome <input required maxLength={80} value={form.name} onChange={set('name')} /></label>
          <label>E-mail <input required type="email" maxLength={120} value={form.email} onChange={set('email')} /></label>
          <label>Telefone <input maxLength={30} value={form.phone} onChange={set('phone')} /></label>
          <label>Plano <input maxLength={60} value={form.planName} onChange={set('planName')} /></label>
          <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Matricular aluno'}</Button>
        </form>
      </section>
    </div>
  )
}
