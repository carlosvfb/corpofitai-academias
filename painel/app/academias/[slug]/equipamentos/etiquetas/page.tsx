'use client'
// Etiquetas das máquinas para imprimir e colar: a logo da academia em cima, o número bem grande e o
// nome do exercício embaixo. As cores (fundo, número e nome) o gerente escolhe aqui; sem escolha,
// vêm da marca da academia (lib/label-colors.ts escolhe as que se leem de longe). Cada etiqueta sai com 9 cm de largura por 13 cm de altura, quatro por folha A4, com
// linhas pontilhadas para o corte.
import { useEffect, useState } from 'react'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import { canManage } from '@/lib/labels.ts'
import { Notices } from '@/components/PageHead.tsx'
import type { Equipment } from '@/lib/types.ts'
import { deviceLabels } from '@/lib/devices.ts'
import { labelColors, contrastRatio, LABEL_MIN_CONTRAST } from '@/lib/label-colors.ts'

type Colors = { bg: string; number: string; text: string }
const COLOR_FIELDS: Array<[keyof Colors, string]> = [['bg', 'Fundo'], ['number', 'Número'], ['text', 'Nome do exercício']]

const PER_SHEET = 4
// Largura da folha A4 na tela (210 mm a 96 dpi), para encolher a prévia em telas menores.
const SHEET_PX = 794

/** No celular a prévia da folha encolhe para caber na tela; a impressão sai sempre no tamanho real. */
function useSheetScale(): number {
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const fit = () => setScale(Math.min(1, (document.documentElement.clientWidth - 32) / SHEET_PX))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return scale
}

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
  .sheet { box-shadow: none !important; break-after: page; page-break-after: always; zoom: 1 !important }
  .sheet:last-child { break-after: auto; page-break-after: auto }
}
`

const chunk = <T,>(list: T[], size: number): T[][] => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size))

export default function Etiquetas() {
  const { name, logoUrl, brand, role } = useGym()
  const manager = canManage(role)
  const { data, error, reload } = useGymData<{ equipment: Equipment[]; labelColors: Colors | null }>('/api/academia/equipamentos')
  const post = useGymPost()
  const [only, setOnly] = useState('')
  const scale = useSheetScale()
  const fromBrand = labelColors(brand?.primary, brand?.accent)
  const [colors, setColors] = useState<Colors>(fromBrand)
  const [saved, setSaved] = useState<Colors | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (data) { setSaved(data.labelColors); setColors(data.labelColors || fromBrand) } }, [data]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return <Notices error={error} notice={error ? '' : 'Carregando…'} />

  const changed = JSON.stringify(colors) !== JSON.stringify(saved || fromBrand)
  const weak = (['number', 'text'] as const).filter(k => contrastRatio(colors[k], colors.bg) < LABEL_MIN_CONTRAST)
  async function save(next: Colors | null) {
    setBusy(true); setMsg('')
    try {
      await post('/api/academia/etiquetas/cores', next || {})
      setMsg(next ? 'Cores das etiquetas salvas.' : 'As etiquetas voltaram para as cores da academia.')
      await reload()
    } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
  }

  const all = deviceLabels(data.equipment)
  const labels = only ? all.filter(l => l.number === only) : all
  const sheets = chunk(labels, PER_SHEET)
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
        <div className="card" style={{ padding: 16, display: 'grid', gap: 12 }}>
          <strong>Cores das etiquetas</strong>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'end' }}>
            {COLOR_FIELDS.map(([k, label]) => (
              <label key={k} className="field" style={{ margin: 0, display: 'grid', gap: 6 }}>
                <span>{label}</span>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input type="color" className="input" style={{ width: 56, height: 40, padding: 4 }} value={colors[k]} disabled={!manager} onChange={e => setColors(c => ({ ...c, [k]: e.target.value }))} />
                  <code style={{ fontSize: 13 }}>{colors[k]}</code>
                </span>
              </label>
            ))}
          </div>
          {weak.length > 0 && <p className="muted" style={{ margin: 0, color: 'var(--warn, #f5a524)' }}>Pouco contraste {weak.length === 2 ? 'no número e no nome' : weak[0] === 'number' ? 'no número' : 'no nome'}: de longe fica difícil de ler. Escolha uma cor mais clara ou mais escura que o fundo.</p>}
          {manager ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" className="btn btn-sm btn-primary" disabled={busy || !changed} onClick={() => save(colors)}>{busy ? 'Salvando…' : 'Salvar cores'}</button>
              <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => { setColors(fromBrand); if (saved) save(null) }}>Usar as cores da academia</button>
              {msg && <span className="muted" role="status">{msg}</span>}
            </div>
          ) : <p className="muted" style={{ margin: 0 }}>Só o gerente muda as cores.</p>}
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Cada etiqueta sai com <strong>9 cm de largura por 13 cm de altura</strong>, quatro por folha A4. Corte nas linhas pontilhadas.
          Na janela de impressão, escolha papel A4, escala 100% (tamanho real, sem &quot;ajustar à página&quot;) e ligue &quot;Gráficos de fundo&quot; para sair a cor da academia.
        </p>
      </div>
      {!all.length && <p className="empty">Nenhum aparelho com número ainda. Dê um número aos aparelhos em Equipamentos.</p>}
      <div className="sheets" style={vars}>
        {sheets.map((sheet, i) => (
          <div key={i} className="sheet" style={scale < 1 ? { zoom: scale } : undefined} aria-label={`Folha ${i + 1} de ${sheets.length}`}>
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
