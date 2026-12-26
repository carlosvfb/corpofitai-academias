'use client'
// Superadmin: o contrato da academia com a plataforma (e aditivos). Enviar um PDF ou foto direto ao
// Blob privado, abrir e tirar cada um. Cada envio fica guardado, do mais novo para o mais antigo.
import { useRef, useState } from 'react'
import { uploadPresigned } from '@vercel/blob/client'
import { GYM_DOC_TYPES, MAX_GYM_DOC_BYTES, gymDocPathFor, gymDocUrlFor, type GymDoc } from '@/lib/gym-docs.ts'

type Props = { gym: { id: string; name: string; documents?: GymDoc[] }; onChange: (msg: string) => void; onError: (msg: string) => void }

const when = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { dateStyle: 'short' })
const sizeOf = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

export default function GymDocsCell({ gym, onChange, onError }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState('')
  const docs = gym.documents || []

  async function send() {
    const file = fileRef.current?.files?.[0]
    if (!file) return
    setBusy('send')
    try {
      if (!GYM_DOC_TYPES[file.type]) throw new Error('Envie um PDF ou uma foto (JPEG, PNG ou WebP).')
      if (file.size > MAX_GYM_DOC_BYTES) throw new Error('O arquivo pode ter até 20 MB.')
      const pathname = gymDocPathFor(gym.id, file.type, Date.now().toString(36))
      if (!pathname) throw new Error('Não deu para preparar o envio.')
      const blob = await uploadPresigned(pathname, file, { access: 'private', handleUploadUrl: '/api/academia-documento/upload', clientPayload: JSON.stringify({ gymId: gym.id }), contentType: file.type })
      const res = await fetch(`/api/academia-documento/${gym.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pathname: blob.pathname, fileName: file.name }) })
      const out = await res.json().catch(() => ({})) as { error?: string }
      if (!res.ok) throw new Error(out.error || 'Não foi possível salvar o contrato.')
      onChange(`Contrato de ${gym.name} guardado.`)
    } catch (e) { onError((e as Error).message || 'O envio falhou.') }
    finally { setBusy(''); if (fileRef.current) fileRef.current.value = '' }
  }

  async function remove(doc: GymDoc) {
    if (!window.confirm(`Tirar "${doc.fileName}" de ${gym.name}? O arquivo é apagado e não volta.`)) return
    setBusy(doc.id)
    try {
      const res = await fetch(`/api/academia-documento/${gym.id}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: doc.id }) })
      const out = await res.json().catch(() => ({})) as { error?: string }
      if (!res.ok) throw new Error(out.error || 'Não foi possível tirar o documento.')
      onChange(`"${doc.fileName}" tirado de ${gym.name}.`)
    } catch (e) { onError((e as Error).message || 'Não deu para tirar o documento.') }
    finally { setBusy('') }
  }

  return (
    <div style={{ width: '100%', marginTop: 6 }}>
      <div className="sub" style={{ marginBottom: 6 }}>
        Contrato da academia{docs.length ? ` · ${docs.length} arquivo${docs.length > 1 ? 's' : ''}` : ' · nenhum enviado'}
      </div>
      {docs.length > 0 && (
        <ul style={{ listStyle: 'none', margin: '0 0 8px', padding: 0, display: 'grid', gap: 4 }}>
          {docs.map(d => (
            <li key={d.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <a href={gymDocUrlFor(gym.id, d.pathname)} target="_blank" rel="noopener" style={{ wordBreak: 'break-all' }}>{d.fileName}</a>
              <span className="muted" style={{ fontSize: 12 }}>{when(d.uploadedAt)} · {sizeOf(d.size)}</span>
              <button type="button" className="btn btn-sm btn-ghost" disabled={!!busy} onClick={() => remove(d)}>{busy === d.id ? 'Tirando…' : 'Tirar'}</button>
            </li>
          ))}
        </ul>
      )}
      <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" hidden onChange={send} aria-label={`Contrato de ${gym.name}`} />
      <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => fileRef.current?.click()}>{busy === 'send' ? 'Enviando…' : docs.length ? 'Enviar outro' : 'Enviar contrato'}</button>
    </div>
  )
}
