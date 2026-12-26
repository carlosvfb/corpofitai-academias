// Aparelhos numerados: ordem da lista e etiquetas para imprimir (a API manda nas regras,
// api/gyms/equipment.js).
import type { DeviceKind, Equipment } from './types.ts'

const byNumber = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true })

/** Numerados primeiro, em ordem de número; os sem número depois, por nome. */
export function sortDevices(list: Equipment[]): Equipment[] {
  return [...list].sort((a, b) => (a.number && b.number ? byNumber(a.number, b.number) : a.number ? -1 : b.number ? 1 : a.name.localeCompare(b.name, 'pt-BR')))
}

/** Uma etiqueta por aparelho numerado: o número grande e o nome do aparelho. */
export function deviceLabels(list: Equipment[]): { number: string; label: string }[] {
  return sortDevices(list).filter(e => e.number).map(e => ({ number: e.number as string, label: e.name }))
}

export const kindLabel = (kinds: DeviceKind[], id?: string) => (id ? kinds.find(k => k.id === id)?.label || '' : '')
