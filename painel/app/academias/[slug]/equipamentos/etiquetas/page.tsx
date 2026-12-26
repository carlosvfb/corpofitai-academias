'use client'
// Etiquetas das máquinas para imprimir e colar: a logo da academia em cima, o número bem grande e o
// nome da máquina embaixo. Duas por folha A4, recortando ao meio.
import { useState } from 'react'
import { useGym, useGymData } from '@/components/GymContext.tsx'
import { Notices } from '@/components/PageHead.tsx'
import type { GymKit, KitOptions } from '@/lib/types.ts'
import { labelsOf, type NumberableItem } from '@/lib/machine-numbers.ts'

const PRINT_CSS = `
@page { size: A4; margin: 0 }
@media print {
  .side, .no-print { display: none !important }
  .shell, .main { display: block !important; padding: 0 !important; margin: 0 !important; background: #fff !important }
  body { background: #fff !important }
  .labels { gap: 0 !important }
  .label { box-shadow: none !important; border-radius: 0 !important; border: 0 !important; border-bottom: 1px dashed #bbb !important; height: 148.5mm !important; width: 210mm !important; margin: 0 !important }
  .label:nth-child(2n) { break-after: page; border-bottom: 0 !important }
}
.labels { display: grid; gap: 20px; justify-content: center }
.label { width: 210mm; max-width: 100%; aspect-ratio: 210 / 148.5; background: #fff; color: #111; border-radius: 14px; box-shadow: 0 10px 40px rgba(0,0,0,.35); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2mm; padding: 10mm; box-sizing: border-box; text-align: center; overflow: hidden }
.label * { color: #111 }
.label img { height: 26mm; max-width: 80mm; object-fit: contain }
.label .mark { width: 26mm; height: 26mm; border-radius: 6mm; display: grid; place-items: center; font-size: 16mm; font-weight: 800; background: var(--brand, #111); color: var(--brand-ink, #fff) !important }
.label .gym { font-size: 5mm; letter-spacing: .14em; text-transform: uppercase; color: #555 !important }
.label .num { font-size: 72mm; line-height: .9; font-weight: 900; letter-spacing: -.02em; font-family: inherit }
.label .num.long { font-size: 50mm }
.label .name { font-size: 9mm; font-weight: 700 }
`

export default function Etiquetas() {
  const { name, logoUrl } = useGym()
  const { data, error } = useGymData<{ options: KitOptions; kit: GymKit }>('/api/academia/kit')
  const [only, setOnly] = useState('')
  if (!data) return <Notices error={error} notice={error ? '' : 'Carregando…'} />

  const items: NumberableItem[] = [
    ...data.options.machines.map(o => ({ ...o, field: 'machines' as const })),
    ...data.options.equipment.map(o => ({ ...o, field: 'equipment' as const }))
  ]
  const all = labelsOf(items, data.kit.numbers || {}, data.kit.names || {})
  const labels = only ? all.filter(l => l.number === only) : all

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="no-print" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 20 }}>
        <button type="button" className="btn btn-primary" disabled={!labels.length} onClick={() => window.print()}>Imprimir {labels.length === 1 ? 'etiqueta' : `${labels.length} etiquetas`}</button>
        <button type="button" className="btn btn-ghost" onClick={() => history.back()}>Voltar</button>
        {all.length > 1 && (
          <select className="select" aria-label="Quais etiquetas" value={only} onChange={e => setOnly(e.target.value)} style={{ minWidth: 220 }}>
            <option value="">Todas ({all.length})</option>
            {all.map(l => <option key={l.number + l.label} value={l.number}>Só a {l.number} · {l.label}</option>)}
          </select>
        )}
        <span className="muted">Duas por folha A4: recorte na linha pontilhada.</span>
      </div>
      {!all.length && <p className="empty">Nenhuma máquina numerada ainda. Dê os números em Equipamentos e salve.</p>}
      <div className="labels">
        {labels.map(l => (
          <section key={l.number + l.label} className="label" aria-label={`Máquina ${l.number}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logoUrl ? <img src={logoUrl} alt="" /> : <span className="mark">{name.slice(0, 1).toUpperCase()}</span>}
            <div className="gym">{name}</div>
            <div className={`num${l.number.length > 3 ? ' long' : ''}`}>{l.number}</div>
            <div className="name">{l.label}</div>
          </section>
        ))}
      </div>
    </>
  )
}
