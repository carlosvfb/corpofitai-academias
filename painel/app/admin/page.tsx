'use client'
// Cadastro das academias (super-admin). Cada academia ganha um endereço (slug), cores da marca
// e situação. O app nativo de cada uma é gerado a partir desses dados.
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { call } from '@/lib/client.ts'
import { GYM_STATUS } from '@/lib/labels.ts'
import type { ApkRecord } from '@/lib/apk.ts'
import type { ApkBuild } from '@/lib/apk-build.ts'
import ApkCell from '@/components/ApkCell.tsx'
import BrandCell from '@/components/BrandCell.tsx'
import AiCell from '@/components/AiCell.tsx'
import DataCell from '@/components/DataCell.tsx'
import GymDocsCell from '@/components/GymDocsCell.tsx'
import type { GymDoc } from '@/lib/gym-docs.ts'

type Gym = {
  id: string; slug: string; name: string; appName?: string; logoUrl?: string; aiEnabled?: boolean; city: string; contact: string; status: string; demo?: boolean
  brand: { primary: string; accent: string }; apk?: ApkRecord | null; apkBuild?: ApkBuild | null; documents?: GymDoc[]
}

const EMPTY = { name: '', appName: '', slug: '', city: '', contact: '', primary: '#d4ff3a', accent: '#3ddc84' }
const STATUS_BADGE: Record<string, string> = { active: 'badge-ok', draft: 'badge-warn', paused: 'badge-bad' }

export default function AdminAcademias() {
  const [gyms, setGyms] = useState<Gym[] | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => call<{ gyms: Gym[] }>('/api/admin/academias').then(r => setGyms(r.gyms)).catch(e => setError(e.message))
  useEffect(() => { load() }, [])
  // A releitura silenciosa enquanto um APK é gerado (components/ApkCell.tsx).
  const refresh = useCallback(() => { call<{ gyms: Gym[] }>('/api/admin/academias').then(r => setGyms(r.gyms)).catch(() => {}) }, [])

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  async function create(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const r = await call<{ gym: Gym }>('/api/admin/academias', {
        name: form.name, appName: form.appName, slug: form.slug || undefined, city: form.city, contact: form.contact,
        brand: { primary: form.primary, accent: form.accent }
      })
      setNotice(`Academia "${r.gym.name}" cadastrada em /academias/${r.gym.slug}.`)
      setForm(EMPTY)
      await load()
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  async function setStatus(gym: Gym, status: string) {
    setError(''); setNotice('')
    try { await call('/api/admin/academias/update', { id: gym.id, status }); await load() }
    catch (err) { setError((err as Error).message) }
  }

  const count = (status: string) => gyms?.filter(g => g.status === status).length ?? '–'

  return (
    <>
      <header className="page-head">
        <div><p className="eyebrow">Central CorpoFit AI</p><h1 className="display">Academias</h1></div>
      </header>
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      {notice && <p role="status" className="notice notice-ok">{notice}</p>}

      <div className="stats">
        <div className="card stat"><span className="eyebrow">Cadastradas</span><div className="value">{gyms?.length ?? '–'}</div><div className="hint">no total</div></div>
        <div className="card stat"><span className="eyebrow">Ativas</span><div className="value">{count('active')}</div><div className="hint">com app no ar</div></div>
        <div className="card stat"><span className="eyebrow">Em preparação</span><div className="value">{count('draft')}</div><div className="hint">rascunhos</div></div>
      </div>

      <div className="grid grid-2">
        <section className="card" aria-label="Lista de academias">
          <h2 className="display">Todas</h2>
          {gyms === null && !error && <p className="muted">Carregando…</p>}
          {gyms?.length === 0 && <p className="empty">Nenhuma academia ainda. Cadastre a primeira ao lado.</p>}
          <ul className="rows">
            {gyms?.map(g => (
              <li key={g.id} className="row">
                <span className="swatch" style={{ background: g.brand?.primary }} aria-hidden />
                <div className="grow">
                  <strong>{g.name}</strong>{g.demo && <span className="badge" style={{ marginLeft: 8 }}>Demo</span>}
                  <div className="sub">/academias/{g.slug}{g.city ? ` · ${g.city}` : ''}</div>
                </div>
                <span className={`badge ${STATUS_BADGE[g.status] || ''}`}>{GYM_STATUS[g.status] || g.status}</span>
                <div className="actions">
                  {Object.keys(GYM_STATUS).filter(s => s !== g.status).map(s => (
                    <button key={s} className="btn btn-sm" onClick={() => setStatus(g, s)}>{GYM_STATUS[s]}</button>
                  ))}
                  <Link className="btn btn-sm btn-primary" style={{ display: 'inline-grid', placeItems: 'center' }} href={`/academias/${g.slug}`}>Abrir painel</Link>
                </div>
                <BrandCell
                  key={`brand-${g.id}-${g.logoUrl || ""}`} gym={g}
                  onChange={msg => { setError(""); setNotice(msg); load() }}
                  onError={msg => { setNotice(""); setError(msg) }}
                />
                <AiCell
                  gym={g}
                  onChange={msg => { setError(""); setNotice(msg); load() }}
                  onError={msg => { setNotice(""); setError(msg) }}
                />
                <ApkCell
                  gymId={g.id} gymName={g.name} apk={g.apk} build={g.apkBuild} onRefresh={refresh}
                  onChange={msg => { setError(''); setNotice(msg); load() }}
                  onError={msg => { setNotice(''); setError(msg) }}
                />
                <GymDocsCell
                  gym={g}
                  onChange={msg => { setError(''); setNotice(msg); load() }}
                  onError={msg => { setNotice(''); setError(msg) }}
                />
                <DataCell
                  gym={g}
                  onChange={msg => { setError(''); setNotice(msg); load() }}
                  onError={msg => { setNotice(''); setError(msg) }}
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="card" aria-labelledby="nova-academia">
          <h2 id="nova-academia" className="display">Nova academia</h2>
          <form onSubmit={create}>
            <div className="field"><label htmlFor="g-name">Nome</label><input id="g-name" className="input" required maxLength={60} value={form.name} onChange={set('name')} /></div>
            <div className="field"><label htmlFor="g-appname">Nome sob o ícone do app (opcional)</label><input id="g-appname" className="input" maxLength={30} placeholder="usa o nome da academia" value={form.appName} onChange={set('appName')} /></div>
            <div className="field"><label htmlFor="g-slug">Endereço (opcional)</label><input id="g-slug" className="input" maxLength={40} placeholder="gerado a partir do nome" value={form.slug} onChange={set('slug')} /></div>
            <div className="form-row">
              <div className="field"><label htmlFor="g-city">Cidade</label><input id="g-city" className="input" maxLength={60} value={form.city} onChange={set('city')} /></div>
              <div className="field"><label htmlFor="g-contact">Contato</label><input id="g-contact" className="input" maxLength={120} value={form.contact} onChange={set('contact')} /></div>
            </div>
            <div className="form-row" style={{ marginTop: 16 }}>
              <div className="field"><label htmlFor="g-primary">Cor principal</label><input id="g-primary" className="input" type="color" value={form.primary} onChange={set('primary')} /></div>
              <div className="field"><label htmlFor="g-accent">Cor de destaque</label><input id="g-accent" className="input" type="color" value={form.accent} onChange={set('accent')} /></div>
            </div>
            <button className="btn btn-primary btn-block" style={{ marginTop: 20 }} disabled={busy}>{busy ? 'Salvando…' : 'Cadastrar academia'}</button>
          </form>
        </section>
      </div>
    </>
  )
}
