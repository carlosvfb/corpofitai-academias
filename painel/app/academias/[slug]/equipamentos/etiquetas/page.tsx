'use client'
// Etiquetas das máquinas para imprimir e colar: a logo da academia em cima, o número bem grande e o
// nome do exercício embaixo, nas cores da academia (lib/label-colors.ts escolhe as que se leem de
// longe). Cada etiqueta sai com 9 cm de largura por 13 cm de altura, quatro por folha A4, com
// linhas pontilhadas para o corte.
import { useState } from 'react'
import { useGym, useGymData } from '@/components/GymContext.tsx'
import { Notices } from '@/components/PageHead.tsx'
import type { Equipment } from '@/lib/types.ts'
import { deviceLabels } from '@/lib/devices.ts'
import { labelColors } from '@/lib/label-colors.ts'

const PER_SHEET = 4

// Folha A4 (210 x 297 mm) com uma grade de 2 x 2 células de 90 x 130 mm, centrada. A linha
// pontilhada contorna cada célula: é por ali que se corta. A etiqueta colorida fica 3 mm para dentro,
// com os cantos arredondados, então o corte reto nunca morde a cor.
const PRINT_CSS = `
@page { size: A4 portrait; margin: 0 }
.sheets { display: grid; gap: 24px; justify-content: center }
.sheet { width: 210mm; height: 297mm; background: #fff; box-shadow: 0 10px 40px rgba(0,0,0,.35); display: grid; grid-template-columns: repeat(2, 90mm); grid-template-rows: repeat(2, 130mm); justify-content: center; align-content: center; box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact }
.cell { width: 90mm; height: 130mm; box-sizing: border-box; outline: .25mm dashed #8a8a8a; outline-offset: -.125mm; padding: 3mm; position: relative }
.cell.empty { outline-color: #e5e5e5 }
.label { width: 100%; height: 100%; box-sizing: border-box; border-radius: 6mm; background: var(--label-bg); display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 7mm 5mm 8mm; text-align: center; overflow: hidden }
.label .logo { width: 44mm; height: 44mm; border-radius: 5mm; object-fit: contain; background: rgba(255,255,255,.0) }
.label .mark { width: 40mm; height: 40mm; border-radius: 5mm; display: grid; place-items: center; font-size: 24mm; font-weight: 800; background: var(--label-number); color: var(--label-bg) }
.label .num { color: var(--label-number); font-size: 50mm; line-height: .85; font-weight: 900; letter-spacing: -.03em; font-variant-numeric: tabular-nums }
.label .num.mid { font-size: 38mm }
.label .num.long { font-size: 26mm }
.label .name { color: var(--label-text); font-size: 8.5mm; line-height: 1.1; font-weight: 800; max-width: 100%; overflow-wrap: anywhere }
.label .name.long { font-size: 6.5mm }
@media print {
  .side, .no-print { display: none !important }
  .shell, .main { display: block !important; padding: 0 !important; margin: 0 !important; background: #fff !important }
  body { background: #fff !important }
  .sheets { gap: 0 !important; display: block !important }
  .sheet { box-shadow: none !important; break-after: page; page-break-after: always }
  .sheet:last-child { break-after: auto; page-break-after: auto }
}
`

const chunk = <T,>(list: T[], size: number): T[][] => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size))

export default function Etiquetas() {
  const { name, logoUrl, brand } = useGym()
  const { data, error } = useGymData<{ equipment: Equipment[] }>('/api/academia/equipamentos')
  const [only, setOnly] = useState('')
  if (!data) return <Notices error={error} notice={error ? '' : 'Carregando…'} />

  const all = deviceLabels(data.equipment)
  const labels = only ? all.filter(l => l.number === only) : all
  const sheets = chunk(labels, PER_SHEET)
  const colors = labelColors(brand?.primary, brand?.accent)
  const vars = { ['--label-bg' as string]: colors.bg, ['--label-number' as string]: colors.number, ['--label-text' as string]: colors.text }

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="no-print" style={{ display: 'grid', gap: 10, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" disabled={!labels.length} onClick={() => window.print()}>
            Imprimir {labels.length === 1 ? 'etiqueta' : `${labels.length} etiquetas`}{sheets.length > 1 ? ` (${sheets.length} folhas)` : ''}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => history.back()}>Voltar</button>
          {all.length > 1 && (
            <select className="select" aria-label="Quais etiquetas" value={only} onChange={e => setOnly(e.target.value)} style={{ minWidth: 220 }}>
              <option value="">Todas ({all.length})</option>
              {all.map(l => <option key={l.number + l.label} value={l.number}>Só a {l.number} · {l.label}</option>)}
            </select>
          )}
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Cada etiqueta sai com <strong>9 cm de largura por 13 cm de altura</strong>, quatro por folha A4. Corte nas linhas pontilhadas.
          Na janela de impressão, escolha papel A4, escala 100% (tamanho real, sem &quot;ajustar à página&quot;) e ligue &quot;Gráficos de fundo&quot; para sair a cor da academia.
        </p>
      </div>
      {!all.length && <p className="empty">Nenhum aparelho com número ainda. Dê um número aos aparelhos em Equipamentos.</p>}
      <div className="sheets" style={vars}>
        {sheets.map((sheet, i) => (
          <div key={i} className="sheet" aria-label={`Folha ${i + 1} de ${sheets.length}`}>
            {[...sheet, ...Array(PER_SHEET - sheet.length).fill(null)].map((l, j) => l ? (
              <div key={l.number + l.label} className="cell">
                <section className="label" aria-label={`Máquina ${l.number}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {logoUrl ? <img className="logo" src={logoUrl} alt={name} /> : <span className="mark" aria-label={name}>{name.slice(0, 1).toUpperCase()}</span>}
                  <div className={`num${l.number.length > 3 ? ' long' : l.number.length > 2 ? ' mid' : ''}`}>{l.number}</div>
                  <div className={`name${l.label.length > 22 ? ' long' : ''}`}>{l.label}</div>
                </section>
              </div>
            ) : <div key={`vazio-${j}`} className="cell empty" aria-hidden="true" />)}
          </div>
        ))}
      </div>
    </>
  )
}
