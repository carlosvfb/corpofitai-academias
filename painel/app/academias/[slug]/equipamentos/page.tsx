'use client'
// Equipamentos: o que a academia tem (filtra os exercícios do app) e a lista de aparelhos
// numerados (número colado na máquina, tipo, situação). Só o gerente muda; toda a equipe marca a
// situação e imprime as etiquetas.
import { useState } from 'react'
import { useGym, useGymData } from '@/components/GymContext.tsx'
import PageHead, { Notices, Stat } from '@/components/PageHead.tsx'
import KitCard from '@/components/KitCard.tsx'
import DeviceList from '@/components/DeviceList.tsx'
import { canManage } from '@/lib/labels.ts'
import type { DeviceKind, Equipment } from '@/lib/types.ts'

type Answer = { equipment: Equipment[]; kinds: DeviceKind[]; nextNumber: string }

export default function Equipamentos() {
  const { name, role } = useGym()
  const manager = canManage(role)
  const { data, error, setError, reload } = useGymData<Answer>('/api/academia/equipamentos')
  const [notice, setNotice] = useState('')

  const list = data?.equipment ?? []
  const count = (s: string) => (data ? list.filter(e => e.status === s).length : '–')

  return (
    <>
      <PageHead eyebrow={name} title="Equipamentos" />
      <Notices error={error} notice={notice} />
      {/* Salvar o checklist põe as máquinas recém-marcadas na lista de aparelhos: a lista relê. */}
      <KitCard manager={manager} onSaved={() => { reload() }} />
      <div className="stats" style={{ marginTop: 18 }}>
        <Stat label="Funcionando" value={count('OK')} />
        <Stat label="Em manutenção" value={count('MANUTENCAO')} />
        <Stat label="Fora de uso" value={count('FORA')} />
      </div>
      {data && <DeviceList list={list} kinds={data.kinds || []} nextNumber={data.nextNumber || '1'} manager={manager} reload={reload} onError={setError} onNotice={setNotice} />}
    </>
  )
}
