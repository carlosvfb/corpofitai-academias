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
