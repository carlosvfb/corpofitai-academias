// A tela de manutenção dos aparelhos (sem tela, testada): filtros, contagens, previsão de volta.
import type { Equipment } from './types.ts'

export type DeviceFilters = { query: string; status: '' | 'down' | 'OK' | 'MANUTENCAO' | 'FORA'; kind: string }
export const EMPTY_DEVICE_FILTERS: DeviceFilters = { query: '', status: '', kind: '' }

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const byNumber = (a: Equipment, b: Equipment) => {
  if (!a.number !== !b.number) return a.number ? -1 : 1
  return String(a.number || a.name).localeCompare(String(b.number || b.name), 'pt-BR', { numeric: true })
}

/** Parados primeiro (o que parou por último em cima), depois os que funcionam, por número. */
export function filterDevices(list: Equipment[], f: DeviceFilters): Equipment[] {
  const q = plain(f.query.trim())
  const out = list.filter(d =>
    (!q || plain(d.name).includes(q) || (d.number || '').toLowerCase() === q || (d.number || '').toLowerCase().startsWith(q)) &&
    (!f.status || (f.status === 'down' ? d.status !== 'OK' : d.status === f.status)) &&
    (!f.kind || d.kind === f.kind))
  const down = out.filter(d => d.status !== 'OK').sort((a, b) => (b.statusAt || 0) - (a.statusAt || 0))
  const ok = out.filter(d => d.status === 'OK').sort(byNumber)
  return [...down, ...ok]
}

export function maintenanceCounts(list: Equipment[], reports: { status: string }[]) {
  return {
    ok: list.filter(d => d.status === 'OK').length,
    maintenance: list.filter(d => d.status === 'MANUTENCAO').length,
    out: list.filter(d => d.status === 'FORA').length,
    reports: reports.filter(r => r.status === 'open').length
  }
}

const br = (iso: string) => iso.split('-').reverse().join('/')

/** A previsão de volta, e se já passou. `today` em AAAA-MM-DD. */
export function etaInfo(eta: string | undefined, today: string): { label: string; late: boolean } | null {
  if (!eta) return null
  if (eta === today) return { label: 'Previsão: hoje', late: false }
  return eta < today ? { label: `Previsão vencida: ${br(eta)}`, late: true } : { label: `Previsão: ${br(eta)}`, late: false }
}

const DAY = 24 * 3600 * 1000
export function sinceLabel(at: number | undefined, now: number): string {
  if (!at) return ''
  const days = Math.floor((now - at) / DAY)
  return days <= 0 ? 'parado desde hoje' : `parado há ${days} ${days === 1 ? 'dia' : 'dias'}`
}
