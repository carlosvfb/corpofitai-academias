// Chamadas das telas (no navegador) para a ponte /bff. Lança Error com a mensagem da API.

export async function call<T = Record<string, unknown>>(path: string, body?: unknown): Promise<T> {
  const res = await fetch('/bff' + path, body === undefined
    ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({})) as { error?: string }
  if (!res.ok) throw new Error(data.error || 'Algo deu errado. Tente de novo.')
  return data as T
}

export const gymQuery = (slug: string) => '?gym=' + encodeURIComponent(slug)
