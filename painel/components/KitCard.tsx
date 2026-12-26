'use client'
// O que a academia tem (api/gyms/kit.js). O gerente marca uma vez; o app de todos os alunos e
// professores da academia passa a mostrar só os exercícios que dá para fazer ali.
import { useEffect, useState } from 'react'
import { useGymData, useGymPost } from '@/components/GymContext.tsx'
import type { GymKit, KitOptions } from '@/lib/types.ts'

type Answer = { options: KitOptions; kit: GymKit }
const EMPTY: GymKit = { equipment: [], machines: [] }

export default function KitCard({ manager, onSaved }: { manager: boolean; onSaved?: () => void }) {
  const { data, error, reload } = useGymData<Answer>('/api/academia/kit')
  const post = useGymPost()
  const [kit, setKit] = useState<GymKit>(EMPTY)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => { if (data && !dirty) setKit(data.kit) }, [data, dirty])

  if (!data) return <section className="card"><p className="muted">{error || 'Carregando…'}</p></section>

  const items = [
    ...data.options.equipment.map(o => ({ ...o, field: 'equipment' as const })),
    ...data.options.machines.map(o => ({ ...o, field: 'machines' as const }))
  ]
  const has = (field: 'equipment' | 'machines', id: string) => kit[field].includes(id)
  const toggle = (field: 'equipment' | 'machines', id: string) => {
    if (!manager) return
    setKit(k => ({ ...k, [field]: has(field, id) ? k[field].filter(v => v !== id) : [...k[field], id] }))
    setDirty(true); setMsg('')
  }
  const setGroup = (group: string, on: boolean) => {
    const inGroup = items.filter(i => i.group === group)
    setKit(k => {
      const next = { equipment: [...k.equipment], machines: [...k.machines] }
      for (const i of inGroup) {
        const list = next[i.field].filter(v => v !== i.id)
        next[i.field] = on ? [...list, i.id] : list
      }
      return next
    })
    setDirty(true); setMsg('')
  }

  async function save() {
    setBusy(true); setMsg('')
    try {
      await post('/api/academia/kit', kit)
      setDirty(false)
      await reload()
      onSaved?.()
      setMsg('Salvo. Os apps da academia atualizam na próxima vez que forem abertos.')
    } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
  }

  const total = kit.equipment.length + kit.machines.length

  return (
    <section className="card" aria-labelledby="kit-titulo">
      <h2 id="kit-titulo" className="display">O que a academia tem</h2>
      <p className="muted" style={{ marginTop: 4 }}>
        Marque os equipamentos e as máquinas da academia. O app de alunos e professores passa a mostrar só os exercícios que dá para fazer aqui.
        Exercícios com o peso do corpo aparecem sempre. {total === 0 && 'Sem nada marcado, o app mostra todos os exercícios.'}
      </p>
      {data.options.groups.map(g => {
        const inGroup = items.filter(i => i.group === g.id)
        if (!inGroup.length) return null
        const all = inGroup.every(i => has(i.field, i.id))
        return (
          <div key={g.id} style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <strong>{g.label}</strong>
              {manager && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setGroup(g.id, !all)}>{all ? 'Desmarcar todos' : 'Marcar todos'}</button>}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {inGroup.map(i => {
                const on = has(i.field, i.id)
                return (
                  <button key={i.field + i.id} type="button" aria-pressed={on} disabled={!manager}
                    onClick={() => toggle(i.field, i.id)}
                    className="btn btn-sm"
                    style={on
                      ? { background: 'var(--brand)', color: 'var(--volt-ink)', borderColor: 'var(--brand)' }
                      : { background: 'transparent', color: 'var(--muted)' }}>
                    {on ? '✓ ' : ''}{i.label}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
      {manager && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 22, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" disabled={busy || !dirty} onClick={save}>{busy ? 'Salvando…' : 'Salvar equipamentos'}</button>
          <span className="muted">{kit.equipment.length} equipamentos e {kit.machines.length} máquinas marcados</span>
        </div>
      )}
      {!manager && <p className="muted" style={{ marginTop: 16 }}>Só o gerente muda esta lista.</p>}
      {msg && <p style={{ marginTop: 10 }}>{msg}</p>}
    </section>
  )
}
