// Leitura do QR de entrada na catraca (components/QrReader.tsx). Funções puras.

/** Só o passe de entrada do app do aluno (api/gyms/entry-pass.js) é enviado para conferir. */
export const looksLikePass = (text: string): boolean => /^CFA1\.[A-Za-z0-9_.-]{20,190}$/.test(text.trim())

/** Tempo em que a mesma leitura é ignorada: a câmera vê o mesmo QR várias vezes por segundo. */
export const SAME_CODE_MS = 8000

/**
 * Se esta leitura deve ser conferida: um passe, e não o mesmo que acabou de ser lido.
 * `last` é a última leitura enviada ({ code, at }), ou null.
 */
export function shouldSubmit(last: { code: string; at: number } | null, code: string, now: number): boolean {
  const c = code.trim()
  if (!looksLikePass(c)) return false
  return !(last && last.code === c && now - last.at < SAME_CODE_MS)
}
