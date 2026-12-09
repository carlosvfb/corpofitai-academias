// Área da academia: equipamentos (aparelhos e seu estado). Toda a equipe marca a situação de um
// aparelho; só o gerente cadastra aparelhos novos. As regras ficam no servidor (api/gyms/equipment.js).
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Button } from '../components/ui.jsx'

export const STATUS_LABEL = { OK: 'Funcionando', MANUTENCAO: 'Em manutenção', FORA: 'Fora de uso' }

export function nextStatuses(current) {
  return Object.keys(STATUS_LABEL).filter(s => s !== current)
}

export default function AcademiaEquipamentos() {
  const { slug } = useParams()
  const [items, setItems] = useState(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const query = '?gym=' + encodeURIComponent(slug)

  const load = () => api('/api/academia/equipamentos' + query).then(r => setItems(r.equipment)).catch(e => setError(e.message))
  useEffect(() => { load() }, [slug])

  async function add(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await api('/api/academia/equipamentos' + query, { method: 'POST', body: JSON.stringify({ name: name.trim() }) })
      setName('')
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function setStatus(item, status) {
    setError('')
    try {
      await api('/api/academia/equipamentos/situacao' + query, { method: 'POST', body: JSON.stringify({ id: item.id, status }) })
      await load()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="academia-equipamentos">
      <h1>Equipamentos</h1>
      {error && <p role="alert" className="error">{error}</p>}

      <section aria-label="Aparelhos da academia">
        {items === null && !error && <p>Carregando…</p>}
        {items?.length === 0 && <p>Nenhum aparelho cadastrado ainda.</p>}
        <ul className="equipment-list">
          {items?.map(item => (
            <li key={item.id} className="equipment-card">
              <strong>{item.name}</strong>
              <span className="status">{STATUS_LABEL[item.status]}</span>
              {nextStatuses(item.status).map(s => (
                <Button key={s} onClick={() => setStatus(item, s)}>{STATUS_LABEL[s]}</Button>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="novo-aparelho">
        <h2 id="novo-aparelho">Cadastrar aparelho</h2>
        <p className="sub">Só o gerente cadastra aparelhos novos.</p>
        <form onSubmit={add}>
          <label>Nome <input required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>
          <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Cadastrar'}</Button>
        </form>
      </section>
    </div>
  )
}
