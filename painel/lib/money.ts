// Dinheiro no painel: a API guarda centavos inteiros; a tela mostra e lê reais.

// "89,90", "1.234,56" ou "89.90" viram centavos. Com vírgula, o ponto separa milhar;
// sem vírgula, o ponto é a casa decimal. Texto vazio ou inválido dá NaN.
export function reaisToCents(text: string): number {
  const raw = String(text).trim()
  if (raw === '') return NaN
  const normal = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw
  const n = Number(normal)
  return Number.isFinite(n) ? Math.round(n * 100) : NaN
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function currentPeriod(now: Date = new Date()): string {
  return now.toISOString().slice(0, 7)
}

export function today(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}
