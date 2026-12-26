// O texto do contrato em parágrafos, com os trechos entre **dois asteriscos** em destaque (as
// cláusulas que limitam direitos do aluno, CDC art. 54 § 4º), como o app mostra.

export type Piece = { text: string; strong: boolean }

/** Os parágrafos (separados por linha em branco), cada um em pedaços normais e em destaque. */
export function contractParagraphs(text: string): Piece[][] {
  return (text || '').replace(/\r\n/g, '\n').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => {
    const parts = p.split('**')
    // Um ** sem par fica como texto normal.
    if (parts.length % 2 === 0) return [{ text: p, strong: false }]
    return parts.map((t, i) => ({ text: t, strong: i % 2 === 1 })).filter(x => x.text)
  })
}

/* O bloco do CONTRATANTE (a mesma regra da API, api/gyms/contract.js partyLine e renderContract;
 * mude os dois juntos). O contrato guarda a marca; cada aluno vê os próprios dados no lugar. */
export const PARTY_MARK = '{{CONTRATANTE}}'

export type Party = { name?: string; email?: string; cpf?: string; phone?: string; cep?: string; street?: string; number?: string; complement?: string; city?: string; state?: string; guardianName?: string; guardian?: { name?: string } | null }

const blank = (n: number) => '_'.repeat(n)
const fmtCpf = (v?: string) => (v && /^\d{11}$/.test(v) ? `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6, 9)}-${v.slice(9)}` : '')
const fmtCep = (v?: string) => (v && /^\d{8}$/.test(v) ? `${v.slice(0, 5)}-${v.slice(5)}` : '')

export function partyLine(s?: Party | null): string {
  const street = s?.street ? `${s.street}, nº ${s.number || blank(5)}${s.complement ? `, ${s.complement}` : ''}` : `${blank(22)}, nº ${s?.number || blank(5)}`
  const place = s?.city || s?.state ? `${s.city || blank(12)}/${s.state || blank(2)}` : `${blank(12)}/${blank(2)}`
  const guardianName = s?.guardian?.name || s?.guardianName
  const guardian = guardianName ? `, neste ato representado(a) por seu responsável legal ${guardianName}` : ''
  return `CONTRATANTE: ${s?.name || blank(30)}, CPF ${fmtCpf(s?.cpf) || '___.___.___-__'}, residente na ${street}, ${place}, CEP ${fmtCep(s?.cep) || '_____-___'}, telefone ${s?.phone || blank(14)}, e-mail ${s?.email || blank(20)}${guardian}.`
}

export function renderContract(text: string, student?: Party | null): string {
  const t = text || ''
  return t.includes(PARTY_MARK) ? t.replace(PARTY_MARK, partyLine(student)) : `${partyLine(student)}\n\n${t}`
}

/** O texto em duas partes, antes e depois do bloco (sem marca, tudo vai depois). */
export function splitAroundParty(text: string): { before: string; after: string } {
  const t = (text || '').replace(/\r\n/g, '\n')
  const i = t.indexOf(PARTY_MARK)
  if (i < 0) return { before: '', after: t.trim() }
  return { before: t.slice(0, i).trim(), after: t.slice(i + PARTY_MARK.length).trim() }
}

/** De volta a um texto só, com o bloco entre as duas partes. Vazio dos dois lados: sem contrato. */
export function joinAroundParty(before: string, after: string): string {
  const b = before.trim(), a = after.trim()
  if (!b && !a) return ''
  return [b, PARTY_MARK, a].filter(Boolean).join('\n\n')
}
