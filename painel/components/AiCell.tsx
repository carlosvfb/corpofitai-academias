'use client'

import { useState } from 'react'
import { call } from '@/lib/client.ts'

/* "IA incluída" de uma academia. Ligada, os alunos e a equipe dela usam o Coach com a IA da
   plataforma (o Claude, a mesma chave do CorpoFit AI). Desligada, o app nem mostra o Coach. */
export default function AiCell({ gym, onChange, onError }: {
  gym: { id: string; name: string; aiEnabled?: boolean }
  onChange: (msg: string) => void
  onError: (msg: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const on = !!gym.aiEnabled

  async function toggle() {
    setBusy(true)
    try {
      await call('/api/admin/academias/update', { id: gym.id, aiEnabled: !on })
      onChange(on ? `IA desligada para ${gym.name}.` : `IA incluída para ${gym.name}: os alunos já podem usar o Coach.`)
    } catch (err) { onError((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="apk">
      <div className="apk-line">
        <span className="eyebrow">IA (Coach)</span>
        <span className={`badge ${on ? 'badge-ok' : ''}`}>{on ? 'Incluída' : 'Não incluída'}</span>
        <button className={`btn btn-sm ${on ? '' : 'btn-primary'}`} disabled={busy} onClick={toggle} aria-pressed={on}>
          {busy ? 'Salvando…' : on ? 'Desligar IA' : 'Incluir IA'}
        </button>
      </div>
    </div>
  )
}
