'use client'
// Os campos de um aparelho: número (o que vai colado na máquina), nome e tipo (para o app saber em
// quais exercícios indicar essa máquina). Serve para cadastrar e para editar.
import { useState, type FormEvent } from 'react'
import type { DeviceKind } from '@/lib/types.ts'

export type DeviceValue = { number: string; name: string; kind: string }
type Props = { initial: DeviceValue; kinds: DeviceKind[]; groups: Record<string, string>; submitLabel: string; onSubmit: (v: DeviceValue) => Promise<void>; onCancel?: () => void }

export default function DeviceForm({ initial, kinds, groups, submitLabel, onSubmit, onCancel }: Props) {
  const [value, setValue] = useState<DeviceValue>(initial)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof DeviceValue, v: string) => setValue(x => ({ ...x, [k]: v }))
  // Escolher o tipo num aparelho sem nome já preenche o nome.
  const pickKind = (id: string) => setValue(x => ({ ...x, kind: id, name: x.name.trim() ? x.name : kinds.find(k => k.id === id)?.label || '' }))
  const byGroup = Object.entries(groups).map(([g, label]) => ({ label, items: kinds.filter(k => k.group === g) })).filter(g => g.items.length)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try { await onSubmit({ number: value.number.trim(), name: value.name.trim(), kind: value.kind }) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} style={{ display: 'grid', gridTemplateColumns: '90px minmax(160px, 1fr) minmax(180px, 1fr) auto', gap: 8, alignItems: 'end', width: '100%' }}>
      <div className="field" style={{ margin: 0 }}><label>Nº</label>
        <input className="input" style={{ textAlign: 'center', fontWeight: 700 }} maxLength={8} inputMode="numeric" value={value.number} onChange={e => set('number', e.target.value)} placeholder="34" /></div>
      <div className="field" style={{ margin: 0 }}><label>Nome</label>
        <input className="input" required minLength={2} maxLength={80} value={value.name} onChange={e => set('name', e.target.value)} placeholder="Leg press 45°" /></div>
      <div className="field" style={{ margin: 0 }}><label>Tipo (para o app)</label>
        <select className="select" value={value.kind} onChange={e => pickKind(e.target.value)}>
          <option value="">Sem tipo (não aparece no treino)</option>
          {byGroup.map(g => <optgroup key={g.label} label={g.label}>{g.items.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}</optgroup>)}
        </select></div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>}
      </div>
    </form>
  )
}
