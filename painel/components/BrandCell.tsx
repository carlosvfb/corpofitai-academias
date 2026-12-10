'use client'
// A marca do app de uma academia (super-admin): nome sob o ícone, cores e logo. É o que o app do aluno
// mostra e o que o build do APK da academia usa. O logo vai do navegador direto ao Blob (lib/logo.ts).
import { useRef, useState, type FormEvent } from 'react'
import { uploadPresigned } from '@vercel/blob/client'
import { call } from '@/lib/client.ts'
import { LOGO_TYPES, MAX_LOGO_BYTES, logoPathFor } from '@/lib/logo.ts'

export type BrandGym = {
  id: string; name: string; appName?: string; logoUrl?: string
  brand: { primary: string; accent: string }
}

type Props = { gym: BrandGym; onChange: (msg: string) => void; onError: (msg: string) => void }

export default function BrandCell({ gym, onChange, onError }: Props) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [appName, setAppName] = useState(gym.appName || '')
  const [primary, setPrimary] = useState(gym.brand?.primary || '#7c5cff')
  const [accent, setAccent] = useState(gym.brand?.accent || '#22c55e')
  const fileRef = useRef<HTMLInputElement>(null)

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await call('/api/admin/academias/update', { id: gym.id, appName: appName.trim(), brand: { primary, accent } })
      onChange(`Marca de "${gym.name}" salva.`)
    } catch (err) { onError((err as Error).message) } finally { setBusy(false) }
  }

  async function sendLogo() {
    const file = fileRef.current?.files?.[0]
    if (!file) return
    if (!LOGO_TYPES.includes(file.type)) return onError('O logo precisa ser PNG, JPEG ou WebP.')
    if (file.size > MAX_LOGO_BYTES) return onError('O logo precisa ter até 1 MB.')
    const pathname = logoPathFor(gym.id, file.type, Date.now().toString(36))
    if (!pathname) return onError('Tipo de imagem não aceito.')
    setBusy(true)
    try {
      const blob = await uploadPresigned(pathname, file, {
        access: 'private',
        handleUploadUrl: '/api/logo/upload',
        clientPayload: JSON.stringify({ gymId: gym.id }),
        contentType: file.type
      })
      const res = await fetch(`/api/logo/${gym.id}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pathname: blob.pathname })
      })
      const body = await res.json().catch(() => ({})) as { error?: string }
      if (!res.ok) throw new Error(body.error || 'Não foi possível salvar o logo.')
      onChange(`Logo de "${gym.name}" atualizado.`)
    } catch (err) { onError((err as Error).message || 'O envio do logo falhou.') }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = '' }
  }

  async function removeLogo() {
    if (!window.confirm(`Tirar o logo de "${gym.name}"?`)) return
    setBusy(true)
    try {
      const res = await fetch(`/api/logo/${gym.id}`, { method: 'DELETE' })
      const body = await res.json().catch(() => ({})) as { error?: string }
      if (!res.ok) throw new Error(body.error || 'Não foi possível tirar o logo.')
      onChange(`Logo de "${gym.name}" removido.`)
    } catch (err) { onError((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="apk brand">
      <div className="apk-line">
        <span className="brand-icon" style={{ background: primary }} aria-hidden>
          {gym.logoUrl ? <img src={gym.logoUrl} alt="" /> : (appName || gym.name).slice(0, 1).toUpperCase()}
        </span>
        <span className="eyebrow">Marca do app</span>
        <span className="sub">{appName.trim() || gym.name}</span>
        <div className="actions">
          <button type="button" className="btn btn-sm" onClick={() => setOpen(o => !o)} disabled={busy} aria-expanded={open}>{open ? 'Fechar' : 'Editar marca'}</button>
        </div>
      </div>
      {open && (
        <form className="brand-form" onSubmit={save}>
          <div className="field">
            <label htmlFor={`an-${gym.id}`}>Nome sob o ícone</label>
            <input id={`an-${gym.id}`} className="input" maxLength={30} placeholder={gym.name.slice(0, 30)} value={appName} onChange={e => setAppName(e.target.value)} disabled={busy} />
          </div>
          <div className="field"><label htmlFor={`bp-${gym.id}`}>Cor principal</label><input id={`bp-${gym.id}`} className="input" type="color" value={primary} onChange={e => setPrimary(e.target.value)} disabled={busy} /></div>
          <div className="field"><label htmlFor={`ba-${gym.id}`}>Cor de destaque</label><input id={`ba-${gym.id}`} className="input" type="color" value={accent} onChange={e => setAccent(e.target.value)} disabled={busy} /></div>
          <button className="btn btn-sm btn-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar marca'}</button>
          <div className="brand-logo">
            <label htmlFor={`lg-${gym.id}`}>Logo (PNG, JPEG ou WebP, quadrado, de preferência 512×512 ou maior, até 1 MB)</label>
            <input id={`lg-${gym.id}`} ref={fileRef} className="input" type="file" accept={LOGO_TYPES.join(',')} onChange={sendLogo} disabled={busy} />
            {gym.logoUrl && <button type="button" className="btn btn-sm" onClick={removeLogo} disabled={busy}>Tirar logo</button>}
          </div>
          <p className="hint">Nome, cores e logo aparecem no app do aluno na hora. O ícone e o nome na tela inicial do celular só mudam num APK novo.</p>
        </form>
      )}
    </div>
  )
}
