// Área da academia: equipe. O gerente adiciona a recepção pelo e-mail de uma conta que já existe.
// Quem pode dar ou tirar cada função é decidido no servidor (api/gyms/staff-rules.js).
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Button } from '../components/ui.jsx'

export const ROLE_LABEL = { manager: 'Gerente', reception: 'Recepção' }

export function staffFormPayload(form) {
  return { email: form.email.trim(), role: form.role }
}

export default function AcademiaEquipe() {
  const { slug } = useParams()
  const [staff, setStaff] = useState(null)
  const [form, setForm] = useState({ email: '', role: 'reception' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const query = '?gym=' + encodeURIComponent(slug)

  const load = () => api('/api/academia/equipe' + query).then(r => setStaff(r.staff)).catch(e => setError(e.message))
  useEffect(() => { load() }, [slug])

  async function add(e) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      await api('/api/academia/equipe' + query, { method: 'POST', body: JSON.stringify(staffFormPayload(form)) })
      setForm({ ...form, email: '' })
      setNotice('Pessoa adicionada à equipe.')
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function remove(member) {
    setError(''); setNotice('')
    try {
      await api('/api/academia/equipe/remover' + query, { method: 'POST', body: JSON.stringify({ userId: member.userId }) })
      await load()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="academia-equipe">
      <h1>Equipe</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status">{notice}</p>}

      <section aria-label="Equipe da academia">
        {staff === null && !error && <p>Carregando…</p>}
        {staff?.length === 0 && <p>Ninguém na equipe ainda.</p>}
        <ul className="staff-list">
          {staff?.map(m => (
            <li key={m.userId} className="staff-card">
              <strong>{m.name}</strong>
              <span className="status">{ROLE_LABEL[m.role]}</span>
              <Button onClick={() => remove(m)}>Remover</Button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="adicionar-equipe">
        <h2 id="adicionar-equipe">Adicionar à equipe</h2>
        <p className="sub">A pessoa precisa ter uma conta com este e-mail.</p>
        <form onSubmit={add}>
          <label>E-mail <input required type="email" maxLength={120} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
          <label>Função
            <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
              <option value="reception">Recepção</option>
              <option value="manager">Gerente</option>
            </select>
          </label>
          <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Adicionar'}</Button>
        </form>
      </section>
    </div>
  )
}
