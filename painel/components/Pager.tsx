'use client'
// Páginas de uma lista: "31–60 de 245" com Anterior e Próxima. Some quando cabe numa página só.
type Props = { page: number; pages: number; from: number; to: number; total: number; onPage: (page: number) => void; noun?: [string, string] }

export default function Pager({ page, pages, from, to, total, onPage, noun = ['aluno', 'alunos'] }: Props) {
  if (pages <= 1) return total ? <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>{total} {total === 1 ? noun[0] : noun[1]}</p> : null
  return (
    <nav aria-label="Páginas" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
      <span className="muted" style={{ fontSize: 13 }}>{from}–{to} de {total} · página {page} de {pages}</span>
      <span style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="btn btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Anterior</button>
        <button type="button" className="btn btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Próxima</button>
      </span>
    </nav>
  )
}
