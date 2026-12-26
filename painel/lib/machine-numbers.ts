// Números das máquinas (o que fica colado em cada aparelho): ler o que o gerente digita, numerar em
// sequência e montar as etiquetas. As mesmas regras da API (api/gyms/kit.js cleanNumbers).

export type NumberableItem = { id: string; label: string; group: string; field: 'equipment' | 'machines' }
export type Numbers = Record<string, string[]>
export type NumberNames = Record<string, string>

const NUMBER_RE = /^[A-Za-z0-9-]{1,8}$/
const byNumber = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true })
// Halteres, anilhas e acessórios não têm "máquina 34": só máquinas, polias, bancos e cardio.
const NUMBERABLE_GROUPS = new Set(['polias', 'apoios', 'cardio'])

export const isNumberable = (i: NumberableItem) => i.field === 'machines' || NUMBERABLE_GROUPS.has(i.group)

/** "34, 35 36" → ['34', '35', '36']: separados por vírgula, ponto e vírgula ou espaço, em ordem. */
export function parseNumberList(text: string): string[] {
  const list = String(text || '').split(/[\s,;]+/).map(v => v.trim().toUpperCase()).filter(v => NUMBER_RE.test(v))
  return [...new Set(list)].sort(byNumber)
}

/** Dá o próximo número livre a cada item sem número, na ordem da lista. */
export function autoNumber(items: NumberableItem[], numbers: Numbers): Numbers {
  const used = Object.values(numbers).flat().map(Number).filter(Number.isFinite)
  let next = (used.length ? Math.max(...used) : 0) + 1
  const out: Numbers = { ...numbers }
  for (const i of items) if (!out[i.id]?.length) out[i.id] = [String(next++)]
  return out
}

/** Números usados em mais de um item (o gerente decide se é a mesma máquina servindo para os dois). */
export function repeatedNumbers(numbers: Numbers): string[] {
  const seen = new Map<string, number>()
  for (const n of Object.values(numbers).flat()) seen.set(n, (seen.get(n) || 0) + 1)
  return [...seen].filter(([, c]) => c > 1).map(([n]) => n).sort(byNumber)
}

/** Uma etiqueta por número, em ordem: { number, label }, com o nome que o gerente deu ao número. */
export function labelsOf(items: NumberableItem[], numbers: Numbers, names: NumberNames = {}): { number: string; label: string }[] {
  return items.flatMap(i => (numbers[i.id] || []).map(number => ({ number, label: names[number] || i.label }))).sort((a, b) => byNumber(a.number, b.number))
}
