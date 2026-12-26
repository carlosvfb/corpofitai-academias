'use client'
// Os aparelhos da academia, um por linha: número, nome, tipo e situação. O gerente cadastra, edita
// e exclui; toda a equipe muda a situação e imprime as etiquetas. Só aparelhos com número e tipo,
// funcionando, aparecem no treino do aluno ("Máquina 34").
import { useState } from 'react'
import Link from 'next/link'
import { useGym, useGymPost } from '@/components/GymContext.tsx'
import DeviceForm, { type DeviceValue } from '@/components/DeviceForm.tsx'
import { EQUIPMENT_STATUS } from '@/lib/labels.ts'
import { kindLabel, sortDevices } from '@/lib/devices.ts'
import type { DeviceKind, Equipment } from '@/lib/types.ts'

const BADGE: Record<string, string> = { OK: 'badge-ok', MANUTENCAO: 'badge-warn', FORA: 'badge-bad' }
const GROUPS: Record<string, string> = { pernas: 'Máquinas de pernas', empurrar: 'Máquinas de empurrar', puxar: 'Máquinas de puxar', outras: 'Outras máquinas', polias: 'Polias', apoios: 'Bancos e barra fixa', cardio: 'Cardio' }

type Props = { list: Equipment[]; kinds: DeviceKind[]; nextNumber: string; manager: boolean; reload: () => Promise<void>; onError: (m: string) => void; onNotice: (m: string) => void }

export default function DeviceList({ list, kinds, nextNumber, manager, reload, onError, onNotice }: Props) {
  const { slug } = useGym()
  const post = useGymPost()
  const [editing, setEditing] = useState('')
  const [adding, setAdding] = useState(false)
  const numbered = list.filter(e => e.number).length

  const run = async (fn: () => Promise<unknown>, notice: string) => {
    onError(''); onNotice('')
    try { await fn(); await reload(); onNotice(notice) } catch (e) { onError((e as Error).message); throw e }
  }
  const add = (v: DeviceValue) => run(() => post('/api/academia/equipamentos', v), `${v.number ? `Aparelho ${v.number}, ` : ''}${v.name} cadastrado.`).then(() => setAdding(false))
  const save = (item: Equipment) => (v: DeviceValue) => run(() => post('/api/academia/equipamentos/editar', { id: item.id, ...v }), `${v.name} salvo.`).then(() => setEditing(''))
  async function remove(item: Equipment) {
    if (!window.confirm(`Excluir ${item.number ? `o aparelho ${item.number} (${item.name})` : item.name}? Ele sai da lista e do treino dos alunos.`)) return
    await run(() => post('/api/academia/equipamentos/excluir', { id: item.id }), `${item.name} excluído.`).catch(() => {})
  }
  const setStatus = (item: Equipment, status: string) => run(() => post('/api/academia/equipamentos/situacao', { id: item.id, status }), `${item.name}: ${EQUIPMENT_STATUS[status]}.`).catch(() => {})

  return (
    <section className="card" aria-labelledby="aparelhos-titulo">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h2 id="aparelhos-titulo" className="display" style={{ margin: 0, flex: 1 }}>Aparelhos da academia</h2>
        <Link className="btn" href={`/academias/${slug}/equipamentos/etiquetas`} aria-disabled={!numbered} style={numbered ? undefined : { pointerEvents: 'none', opacity: 0.5 }}>Imprimir etiquetas</Link>
        {manager && !adding && <button type="button" className="btn btn-primary" onClick={() => { setAdding(true); setEditing('') }}>+ Adicionar aparelho</button>}
      </div>
      <p className="muted" style={{ marginTop: 6 }}>
        Cada aparelho tem o número que fica colado nele. Com o tipo escolhido, o aluno vê &quot;Máquina 34&quot; no exercício. Aparelho em manutenção ou fora de uso some do treino até voltar a funcionar.
      </p>
      {adding && (
        <div style={{ padding: 12, border: '1px solid var(--line)', borderRadius: 12, margin: '12px 0' }}>
          <DeviceForm initial={{ number: nextNumber, name: '', kind: '' }} kinds={kinds} groups={GROUPS} submitLabel="Cadastrar" onSubmit={add} onCancel={() => setAdding(false)} />
        </div>
      )}
      {list.length === 0 && <p className="empty">Nenhum aparelho ainda. Marque as máquinas em &quot;O que a academia tem&quot; e salve: elas entram aqui já numeradas.</p>}
      <ul className="rows">
        {sortDevices(list).map(item => (
          <li key={item.id} className="row" style={{ alignItems: 'center' }}>
            {editing === item.id ? (
              <DeviceForm initial={{ number: item.number || '', name: item.name, kind: item.kind || '' }} kinds={kinds} groups={GROUPS} submitLabel="Salvar" onSubmit={save(item)} onCancel={() => setEditing('')} />
            ) : (
              <>
                <span aria-label={item.number ? `Número ${item.number}` : 'Sem número'} style={{ minWidth: 52, height: 40, padding: '0 8px', borderRadius: 10, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 18, background: item.number ? 'var(--brand)' : 'transparent', color: item.number ? 'var(--volt-ink)' : 'var(--muted)', border: item.number ? 0 : '1px dashed var(--line)' }}>{item.number || '–'}</span>
                <div className="grow">
                  <strong>{item.name}</strong>
                  <div className="sub">{kindLabel(kinds, item.kind) || 'Sem tipo: não aparece no treino'}</div>
                </div>
                <span className={`badge ${BADGE[item.status] || ''}`}>{EQUIPMENT_STATUS[item.status] || item.status}</span>
                <select aria-label={`Situação de ${item.name}`} className="select" style={{ width: 170, height: 34 }} value={item.status} onChange={e => setStatus(item, e.target.value)}>
                  {Object.entries(EQUIPMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                {manager && (
                  <div className="actions">
                    <button type="button" className="btn btn-sm" onClick={() => { setEditing(item.id); setAdding(false) }}>Editar</button>
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(item)}>Excluir</button>
                  </div>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
