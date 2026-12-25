'use client'
// O APK de uma academia na lista do super-admin: gerar (build automático no GitHub), baixar, enviar
// (ou substituir) e remover.
// O arquivo vai do navegador direto ao Vercel Blob privado; o painel só autoriza e registra.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { uploadPresigned } from '@vercel/blob/client'
import { MAX_APK_BYTES, formatBytes, uploadPathFor, type ApkRecord } from '@/lib/apk.ts'
import { buildLine, isBuilding, type ApkBuild } from '@/lib/apk-build.ts'

type Props = {
  gymId: string; gymName: string; apk: ApkRecord | null | undefined; build?: ApkBuild | null
  onChange: (message: string) => void; onError: (message: string) => void; onRefresh: () => void
}
// Enquanto gera, a lista é relida de tempos em tempos até o APK novo aparecer.
const POLL_MS = 15_000

const dateOf = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })

export default function ApkCell({ gymId, gymName, apk, build, onChange, onError, onRefresh }: Props) {
  const [open, setOpen] = useState(false)
  const [version, setVersion] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [now, setNow] = useState(() => Date.now())
  const building = isBuilding(build, now)
  useEffect(() => {
    if (!building) return undefined
    const t = setInterval(() => { setNow(Date.now()); onRefresh() }, POLL_MS)
    return () => clearInterval(t)
  }, [building, onRefresh])

  async function generate() {
    if (!window.confirm(`Gerar um APK novo de "${gymName}" com o nome, o logo e as cores de agora? Leva uns 5 minutos; quando ficar pronto, ele substitui o APK atual e os alunos recebem o aviso de atualização.`)) return
    setBusy(true)
    try {
      const res = await fetch(`/api/apk/${gymId}/build`, { method: 'POST' })
      const body = await res.json().catch(() => ({})) as { error?: string; version?: string }
      if (!res.ok) throw new Error(body.error || 'Não foi possível pedir o build.')
      setNow(Date.now())
      onChange(`Gerando o APK de "${gymName}" (versão ${body.version}). Esta tela atualiza sozinha.`)
    } catch (err) { onError((err as Error).message) } finally { setBusy(false) }
  }

  async function send(e: FormEvent) {
    e.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file) return onError('Escolha o arquivo .apk.')
    if (!/\.apk$/i.test(file.name)) return onError('O arquivo precisa terminar em .apk.')
    if (file.size > MAX_APK_BYTES) return onError(`O APK passa de ${formatBytes(MAX_APK_BYTES)}.`)
    setBusy(true); setProgress(0)
    try {
      // Nome único por envio: a permissão assinada vale para este caminho exato, então o sufixo vem daqui.
      const unique = `${file.name.replace(/\.apk$/i, '')}-${Date.now().toString(36)}.apk`
      const blob = await uploadPresigned(uploadPathFor(gymId, unique), file, {
        access: 'private',
        handleUploadUrl: '/api/apk/upload',
        clientPayload: JSON.stringify({ gymId }),
        contentType: 'application/vnd.android.package-archive',
        multipart: file.size > 8 * 1024 * 1024,
        onUploadProgress: p => setProgress(Math.round(p.percentage))
      })
      const res = await fetch(`/api/apk/${gymId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pathname: blob.pathname, version: version.trim(), filename: file.name })
      })
      const body = await res.json().catch(() => ({})) as { error?: string }
      if (!res.ok) throw new Error(body.error || 'Não foi possível registrar o APK.')
      setOpen(false); setVersion('')
      onChange(`APK de "${gymName}" ${apk ? 'substituído' : 'enviado'}.`)
    } catch (err) {
      onError((err as Error).message || 'O envio falhou.')
    } finally { setBusy(false); setProgress(null) }
  }

  async function remove() {
    if (!window.confirm(`Remover o APK de "${gymName}"? O arquivo é apagado do armazenamento.`)) return
    setBusy(true)
    try {
      const res = await fetch(`/api/apk/${gymId}`, { method: 'DELETE' })
      const body = await res.json().catch(() => ({})) as { error?: string }
      if (!res.ok) throw new Error(body.error || 'Não foi possível remover o APK.')
      onChange(`APK de "${gymName}" removido.`)
    } catch (err) { onError((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="apk">
      <div className="apk-line">
        <span className="eyebrow">App Android</span>
        {apk
          ? <span className="sub">{apk.version ? `v${apk.version} · ` : ''}{formatBytes(apk.size)} · enviado em {dateOf(apk.uploadedAt)}</span>
          : <span className="sub">nenhum APK enviado</span>}
        <div className="actions">
          <button type="button" className="btn btn-sm btn-primary" onClick={generate} disabled={busy || building}>{building ? 'Gerando…' : 'Gerar APK'}</button>
          {apk && <a className="btn btn-sm" href={`/api/apk/${gymId}`} download>Baixar APK</a>}
          <button type="button" className="btn btn-sm" onClick={() => setOpen(o => !o)} disabled={busy} aria-expanded={open}>{apk ? 'Substituir' : 'Enviar APK'}</button>
          {apk && <button type="button" className="btn btn-sm" onClick={remove} disabled={busy}>Remover</button>}
        </div>
      </div>
      {(() => {
        const line = buildLine(build, now)
        if (!line) return null
        return <p className={`sub apk-build apk-build-${line.tone}`} role="status">{line.text}{line.tone === 'bad' && build?.logUrl && <> · <a href={build.logUrl} target="_blank" rel="noreferrer">ver o log</a></>}</p>
      })()}
      {open && (
        <form className="apk-form" onSubmit={send}>
          <input ref={fileRef} className="input" type="file" accept=".apk,application/vnd.android.package-archive" aria-label={`Arquivo APK de ${gymName}`} required disabled={busy} />
          <input className="input" placeholder="Versão (ex.: 1.4.6)" maxLength={32} pattern="[0-9A-Za-z.+_\-]*" value={version} onChange={e => setVersion(e.target.value)} aria-label="Versão do APK" disabled={busy} />
          <button className="btn btn-sm btn-primary" disabled={busy}>{busy ? (progress !== null ? `Enviando ${progress}%` : 'Enviando…') : 'Enviar'}</button>
          {progress !== null && <progress max={100} value={progress} aria-label="Progresso do envio" />}
        </form>
      )}
    </div>
  )
}
