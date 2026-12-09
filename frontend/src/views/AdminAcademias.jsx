// Painel super-admin: cadastro das academias (tenants). Cada uma tem marca própria e um endereço
// (slug) que identifica o app dela. A lista e as gravações vão pelas rotas de api/gyms/routes.js.
import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { Button } from '../components/ui.jsx'

const STATUS_LABEL = { draft: 'Rascunho', active: 'Ativa', paused: 'Pausada' }
const EMPTY = { name: '', city: '', contact: '', logoUrl: '', primary: '#7c5cff', accent: '#22c55e' }

export function gymFormPayload(form) {
  return {
    name: form.name,
    city: form.city,
    contact: form.contact,
    logoUrl: form.logoUrl,
    brand: { primary: form.primary, accent: form.accent }
  }
}

export default function AdminAcademias() {
  const [gyms, setGyms] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api('/api/admin/academias').then(r => setGyms(r.gyms)).catch(e => setError(e.message))
  useEffect(() => { load() }, [])

  const set = key => e => setForm({ ...form, [key]: e.target.value })

  async function create(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await api('/api/admin/academias', { method: 'POST', body: JSON.stringify(gymFormPayload(form)) })
      setForm(EMPTY)
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function setStatus(gym, status) {
    setError('')
    try {
      await api('/api/admin/academias/update', { method: 'POST', body: JSON.stringify({ id: gym.id, status }) })
      await load()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="admin-academias">
      <h1>Academias</h1>
      {error && <p role="alert" className="error">{error}</p>}

      <section aria-label="Academias cadastradas">
        {gyms === null && !error && <p>Carregando…</p>}
        {gyms?.length === 0 && <p>Nenhuma academia cadastrada.</p>}
        <ul className="gym-list">
          {gyms?.map(g => (
            <li key={g.id} className="gym-card">
              <span className="gym-swatch" style={{ background: g.brand.primary }} aria-hidden="true" />
              <div>
                <strong>{g.name}</strong>{g.demo && <em> (demonstração)</em>}
                <div className="sub">{g.city || 'Sem cidade'} · endereço: {g.slug}</div>
              </div>
              <span className="status">{STATUS_LABEL[g.status]}</span>
              {g.status !== 'active' && <Button onClick={() => setStatus(g, 'active')}>Ativar</Button>}
              {g.status === 'active' && <Button onClick={() => setStatus(g, 'paused')}>Pausar</Button>}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="nova-academia">
        <h2 id="nova-academia">Nova academia</h2>
        <form onSubmit={create}>
          <label>Nome <input required maxLength={60} value={form.name} onChange={set('name')} /></label>
          <label>Cidade <input maxLength={60} value={form.city} onChange={set('city')} /></label>
          <label>Contato <input maxLength={120} value={form.contact} onChange={set('contact')} /></label>
          <label>Logo (https) <input type="url" pattern="https://.*" value={form.logoUrl} onChange={set('logoUrl')} /></label>
          <label>Cor principal <input type="color" value={form.primary} onChange={set('primary')} /></label>
          <label>Cor de destaque <input type="color" value={form.accent} onChange={set('accent')} /></label>
          <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Cadastrar academia'}</Button>
        </form>
      </section>
    </div>
  )
}
