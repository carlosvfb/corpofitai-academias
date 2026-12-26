'use client'
// Os números das máquinas: o que fica colado em cada aparelho ("34"), para o app dizer ao aluno qual
// máquina usar. Só o gerente muda; toda a equipe imprime as etiquetas.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import type { GymKit, KitOptions } from '@/lib/types.ts'
import { autoNumber, isNumberable, parseNumberList, repeatedNumbers, type NumberableItem, type Numbers } from '@/lib/machine-numbers.ts'

type Answer = { options: KitOptions; kit: GymKit }
const text = (list?: string[]) => (list || []).join(', ')

export default function MachineNumbersCard({ manager }: { manager: boolean }) {
  const { slug } = useGym()
  const { data, error, reload } = useGymData<Answer>('/api/academia/kit')
  const post = useGymPost()
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const saved: Numbers = data?.kit.numbers || {}
  useEffect(() => { if (data && !dirty) setTyped(Object.fromEntries(Object.entries(data.kit.numbers || {}).map(([k, v]) => [k, text(v)]))) }, [data, dirty])

  if (!data) return <section className="card"><p className="muted">{error || 'Carregando…'}</p></section>

  const items: NumberableItem[] = [
    ...data.options.machines.filter(o => data.kit.machines.includes(o.id)).map(o => ({ ...o, field: 'machines' as const })),
    ...data.options.equipment.filter(o => data.kit.equipment.includes(o.id)).map(o => ({ ...o, field: 'equipment' as const }))
  ].filter(isNumberable)
  const numbers: Numbers = Object.fromEntries(items.map(i => [i.id, parseNumberList(typed[i.id] || '')]).filter(([, v]) => v.length))
  const total = Object.values(numbers).flat().length
  const repeated = repeatedNumbers(numbers)
  const edit = (id: string, v: string) => { setTyped(t => ({ ...t, [id]: v })); setDirty(true); setMsg('') }

  function fillSequence() {
    const next = autoNumber(items, numbers)
    setTyped(Object.fromEntries(Object.entries(next).map(([k, v]) => [k, text(v)])))
    setDirty(true); setMsg('')
  }

  async function save() {
    setBusy(true); setMsg('')
    try {
      await post('/api/academia/kit/numeros', { numbers })
      setDirty(false)
      await reload()
      setMsg('Números salvos. O app mostra "Máquina 34" no exercício na próxima vez que for aberto.')
    } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <section className="card" aria-labelledby="numeros-titulo" style={{ marginTop: 18 }}>
      <h2 id="numeros-titulo" className="display">Números das máquinas</h2>
      <p className="muted" style={{ marginTop: 4 }}>
        Dê um número a cada máquina e cole a etiqueta nela. No treino, o aluno vê &quot;Máquina 34&quot; no exercício e acha o aparelho na hora.
        Duas máquinas iguais? Digite os dois números: 34, 35.
      </p>
      {items.length === 0 && <p className="empty">Marque as máquinas da academia acima e salve: elas aparecem aqui para numerar.</p>}
      {items.length > 0 && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10, marginTop: 12 }}>
            {items.map(i => (
              <label key={i.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', border: '1px solid var(--line)', borderRadius: 10 }}>
                <span style={{ flex: 1 }}>{i.label}</span>
                <input className="input" style={{ width: 110, height: 34, textAlign: 'center', fontWeight: 700 }} inputMode="numeric" placeholder="nº" disabled={!manager}
                  aria-label={`Número de ${i.label}`} value={typed[i.id] || ''} onChange={e => edit(i.id, e.target.value)} />
              </label>
            ))}
          </div>
          {repeated.length > 0 && <p className="muted" style={{ marginTop: 10 }}>O número {repeated.join(', ')} está em mais de uma máquina. Tudo bem se for o mesmo aparelho servindo para as duas.</p>}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
            {manager && <button type="button" className="btn btn-primary" disabled={busy || !dirty} onClick={save}>{busy ? 'Salvando…' : 'Salvar números'}</button>}
            {manager && <button type="button" className="btn" onClick={fillSequence}>Numerar em sequência</button>}
            <Link className="btn btn-ghost" aria-disabled={!Object.keys(saved).length} href={`/academias/${slug}/equipamentos/etiquetas`} style={Object.keys(saved).length ? undefined : { pointerEvents: 'none', opacity: 0.5 }}>Imprimir etiquetas</Link>
            <span className="muted">{total} {total === 1 ? 'número' : 'números'}{dirty ? ' (não salvos)' : ''}</span>
          </div>
        </>
      )}
      {!manager && items.length > 0 && <p className="muted" style={{ marginTop: 12 }}>Só o gerente muda os números. As etiquetas, toda a equipe imprime.</p>}
      {msg && <p style={{ marginTop: 10 }}>{msg}</p>}
    </section>
  )
}
