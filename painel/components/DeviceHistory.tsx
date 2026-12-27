'use client'
// O histórico de um aparelho: cada mudança de situação, com quem, quando, motivo e previsão.
import { useGymData } from '@/components/GymContext.tsx'
import { EQUIPMENT_STATUS } from '@/lib/labels.ts'
import type { DeviceLog } from '@/lib/types.ts'

const when = (ms: number) => new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
const br = (iso: string) => iso.split('-').reverse().join('/')

export default function DeviceHistory({ deviceId }: { deviceId: string }) {
  const { data, error } = useGymData<{ history: DeviceLog[] }>('/api/academia/equipamentos/historico', `&id=${encodeURIComponent(deviceId)}`)
  if (error) return <p className="muted" style={{ fontSize: 13 }}>{error}</p>
  if (!data) return <p className="muted" style={{ fontSize: 13 }}>Carregando…</p>
  if (!data.history.length) return <p className="muted" style={{ fontSize: 13, width: '100%' }}>Nenhuma mudança registrada ainda.</p>
  return (
    <ol style={{ width: '100%', margin: '8px 0 0', paddingLeft: 18, display: 'grid', gap: 6, fontSize: 13 }}>
      {data.history.map(h => (
        <li key={h.id}>
          <strong>{EQUIPMENT_STATUS[h.from] || h.from} → {EQUIPMENT_STATUS[h.to] || h.to}</strong>
          <span className="muted"> · {when(h.at)} · {h.byName || 'equipe'}</span>
          {(h.note || h.eta) && <div className="muted">{h.note}{h.note && h.eta ? ' · ' : ''}{h.eta ? `previsão ${br(h.eta)}` : ''}</div>}
        </li>
      ))}
    </ol>
  )
}
