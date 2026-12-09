// Área da academia: catraca. A recepção informa o aluno e o sistema libera ou recusa a entrada.
// A regra fica no servidor (api/gyms/access-control.js).
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Button } from '../components/ui.jsx'

export const REASON_LABEL = {
  ok: 'Liberado',
  'not-found': 'Aluno não encontrado',
  cancelled: 'Matrícula cancelada',
  suspended: 'Matrícula suspensa',
  'not-active': 'Matrícula ainda não ativa',
  unpaid: 'Mensalidade do mês em aberto'
}

export function entryLabel(entry) {
  return entry.allowed ? REASON_LABEL.ok : (REASON_LABEL[entry.reason] || 'Recusado')
}

export default function AcademiaCatraca() {
  const { slug } = useParams()
  const [students, setStudents] = useState([])
  const [studentId, setStudentId] = useState('')
  const [entries, setEntries] = useState(null)
  const [last, setLast] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const query = '?gym=' + encodeURIComponent(slug)

  const load = () => api('/api/academia/catraca' + query).then(r => setEntries(r.entries)).catch(e => setError(e.message))
  useEffect(() => {
    load()
    api('/api/academia/alunos' + query).then(r => setStudents(r.students || [])).catch(() => {})
  }, [slug])

  async function enter(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const r = await api('/api/academia/catraca/entrada' + query, { method: 'POST', body: JSON.stringify({ studentId }) })
      setLast(r.entry)
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="academia-catraca">
      <h1>Catraca</h1>
      {error && <p role="alert" className="error">{error}</p>}

      <section aria-labelledby="registrar-entrada">
        <h2 id="registrar-entrada">Registrar entrada</h2>
        <form onSubmit={enter}>
          <label>Aluno
            <select required value={studentId} onChange={e => setStudentId(e.target.value)}>
              <option value="">Escolha…</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <Button type="submit" disabled={busy || !studentId}>{busy ? 'Verificando…' : 'Verificar entrada'}</Button>
        </form>
        {last && (
          <p role="status" className={last.allowed ? 'ok' : 'error'}>
            {last.name}: {entryLabel(last)}
          </p>
        )}
      </section>

      <section aria-label="Entradas recentes">
        <h2>Entradas recentes</h2>
        {entries === null && !error && <p>Carregando…</p>}
        {entries?.length === 0 && <p>Nenhuma entrada registrada ainda.</p>}
        <ul className="entry-list">
          {entries?.map(en => (
            <li key={en.id} className="entry-card">
              <strong>{en.name || 'Sem nome'}</strong>
              <span>{new Date(en.at).toLocaleString('pt-BR')}</span>
              <span className="status">{entryLabel(en)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
