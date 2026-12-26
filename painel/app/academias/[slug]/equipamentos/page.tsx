'use client'
// Aparelhos da academia. Toda a equipe marca a situação; só o gerente cadastra aparelhos.
import { useState, type FormEvent } from 'react'
import { useGym, useGymData, useGymPost } from '@/components/GymContext.tsx'
import PageHead, { Notices, Stat } from '@/components/PageHead.tsx'
import KitCard from '@/components/KitCard.tsx'
import MachineNumbersCard from '@/components/MachineNumbersCard.tsx'
import { EQUIPMENT_STATUS, canManage } from '@/lib/labels.ts'
import type { Equipment } from '@/lib/types.ts'

const BADGE: Record<string, string> = { OK: 'badge-ok', MANUTENCAO: 'badge-warn', FORA: 'badge-bad' }

export default function Equipamentos() {
  const { name, role } = useGym()
  const manager = canManage(role)
  const { data, error, setError, reload } = useGymData<{ equipment: Equipment[] }>('/api/academia/equipamentos')
  const post = useGymPost()
  const [itemName, setItemName] = useState('')
  // Salvar os equipamentos muda a lista de máquinas para numerar: o cartão dos números relê.
  const [kitVersion, setKitVersion] = useState(0)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function create(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      await post('/api/academia/equipamentos', { name: itemName })
      setNotice(`"${itemName}" cadastrado.`)
      setItemName('')
      await reload()
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  async function setStatus(item: Equipment, status: string) {
    setError(''); setNotice('')
    try { await post('/api/academia/equipamentos/situacao', { id: item.id, status }); await reload() }
    catch (err) { setError((err as Error).message) }
  }

  const list = data?.equipment ?? []
  const count = (s: string) => (data ? list.filter(e => e.status === s).length : '–')

  return (
    <>
      <PageHead eyebrow={name} title="Equipamentos" />
      <Notices error={error} notice={notice} />
      <KitCard manager={manager} onSaved={() => setKitVersion(v => v + 1)} />
      <MachineNumbersCard key={kitVersion} manager={manager} />
      <h2 className="display" style={{ margin: '28px 0 12px' }}>Aparelhos e manutenção</h2>
      <div className="stats">
        <Stat label="Funcionando" value={count('OK')} />
        <Stat label="Em manutenção" value={count('MANUTENCAO')} />
        <Stat label="Fora de uso" value={count('FORA')} />
      </div>
      <div className={manager ? 'grid grid-2' : 'grid'}>
        <section className="card" aria-label="Lista de aparelhos">
          {data && list.length === 0 && <p className="empty">Nenhum aparelho cadastrado.</p>}
          <ul className="rows">
            {list.map(item => (
              <li key={item.id} className="row">
                <div className="grow"><strong>{item.name}</strong></div>
                <span className={`badge ${BADGE[item.status] || ''}`}>{EQUIPMENT_STATUS[item.status] || item.status}</span>
                <select aria-label={`Situação de ${item.name}`} className="select" style={{ width: 180, height: 34 }} value={item.status} onChange={e => setStatus(item, e.target.value)}>
                  {Object.entries(EQUIPMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </section>
        {manager && (
          <section className="card" aria-labelledby="novo-aparelho">
            <h2 id="novo-aparelho" className="display">Novo aparelho</h2>
            <form onSubmit={create}>
              <div className="field"><label htmlFor="e-nome">Nome</label><input id="e-nome" className="input" required maxLength={60} placeholder="Leg press 45°" value={itemName} onChange={e => setItemName(e.target.value)} /></div>
              <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Salvando…' : 'Cadastrar aparelho'}</button>
            </form>
          </section>
        )}
      </div>
    </>
  )
}
