'use client'
// O contrato assinado em papel de um aluno: enviar (foto ou PDF, direto ao Blob privado) e abrir o
// último enviado. Cada envio fica guardado; enviar de novo não apaga o anterior.
import { useRef, useState } from 'react'
import { uploadPresigned } from '@vercel/blob/client'
import { MAX_SIGNED_BYTES, SIGNED_TYPES, signedPathFor, signedUrlFor } from '@/lib/signed-contract.ts'

type Signed = { count: number; at: number; pathname: string; fileName: string } | null
type Props = { gymId: string; studentId: string; studentName: string; signed: Signed; onDone: (notice: string) => Promise<void>; onError: (msg: string) => void }

const when = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { dateStyle: 'short' })

export default function SignedContractCell({ gymId, studentId, studentName, signed, onDone, onError }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function send() {
    const file = fileRef.current?.files?.[0]
    if (!file) return
    setBusy(true)
    try {
      if (!SIGNED_TYPES[file.type]) throw new Error('Envie um PDF ou uma foto (JPEG, PNG ou WebP).')
      if (file.size > MAX_SIGNED_BYTES) throw new Error('O arquivo pode ter até 10 MB. Tire a foto com menos resolução ou salve o PDF menor.')
      const pathname = signedPathFor(gymId, studentId, file.type, Date.now().toString(36))
      if (!pathname) throw new Error('Não deu para preparar o envio deste aluno.')
      const blob = await uploadPresigned(pathname, file, { access: 'private', handleUploadUrl: '/api/contrato-assinado/upload', clientPayload: JSON.stringify({ gymId }), contentType: file.type })
      const res = await fetch(`/api/contrato-assinado/${gymId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ studentId, pathname: blob.pathname, fileName: file.name }) })
      const out = await res.json().catch(() => ({})) as { error?: string }
      if (!res.ok) throw new Error(out.error || 'Não foi possível salvar o contrato.')
      await onDone(`Contrato assinado de ${studentName} guardado.`)
    } catch (e) { onError((e as Error).message || 'O envio falhou.') }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = '' }
  }

  return (
    <>
      {signed && <a className="btn btn-sm btn-ghost" href={signedUrlFor(gymId, signed.pathname)} target="_blank" rel="noopener" title={`${signed.fileName}${signed.count > 1 ? ` · ${signed.count} envios` : ''}`}>Ver assinado · {when(signed.at)}</a>}
      <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" hidden onChange={send} aria-label={`Contrato assinado de ${studentName}`} />
      <button type="button" className="btn btn-sm" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'Enviando…' : signed ? 'Enviar outro' : 'Enviar assinado'}</button>
    </>
  )
}
