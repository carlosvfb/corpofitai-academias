'use client'
// Mudar a situação de um aparelho: Funcionando, Em manutenção ou Fora de uso, com o motivo (só a
// equipe vê) e a previsão de volta (o app mostra ao aluno).
import { useState, type FormEvent } from 'react'
import { EQUIPMENT_STATUS } from '@/lib/labels.ts'
import { today } from '@/lib/money.ts'
import type { Equipment } from '@/lib/types.ts'

type Props = { device: Equipment; initial?: string; onSave: (body: { id: string; status: string; note: string; eta: string }) => Promise<void>; onCancel: () => void }

export default function DeviceStatusForm({ device, initial, onSave, onCancel }: Props) {
  const [status, setStatus] = useState(initial || (device.status === 'OK' ? 'MANUTENCAO' : device.status))
  const [note, setNote] = useState(device.status === 'OK' ? '' : device.statusNote || '')
  const [eta, setEta] = useState(device.status === 'OK' ? '' : device.statusEta || '')
  const [busy, setBusy] = useState(false)
  const id = `st-${device.id}`

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try { await onSave({ id: device.id, status, note: note.trim(), eta: status === 'OK' ? '' : eta }) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="card" style={{ width: '100%', marginTop: 8, padding: 16, display: 'grid', gap: 12 }}>
      <div role="radiogroup" aria-label="Situação" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {Object.entries(EQUIPMENT_STATUS).map(([k, v]) => (
          <button key={k} type="button" role="radio" aria-checked={status === k} className={`btn btn-sm ${status === k ? 'btn-primary' : ''}`} onClick={() => setStatus(k)}>{v}</button>
        ))}
      </div>
      <div className="field" style={{ margin: 0 }}>
        <label htmlFor={`${id}-note`}>{status === 'OK' ? 'O que foi feito (opcional)' : 'Motivo (só a equipe vê)'}</label>
        <input id={`${id}-note`} className="input" maxLength={300} placeholder={status === 'OK' ? 'Troca do cabo, regulagem…' : 'Cabo rompido, aguardando peça…'} value={note} onChange={e => setNote(e.target.value)} />
      </div>
      {status !== 'OK' && (
        <div className="field" style={{ margin: 0 }}>
          <label htmlFor={`${id}-eta`}>Previsão de volta (opcional, o aluno vê no app)</label>
          <input id={`${id}-eta`} className="input" type="date" min={today()} value={eta} onChange={e => setEta(e.target.value)} />
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-sm btn-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={onCancel}>Voltar</button>
      </div>
    </form>
  )
}
