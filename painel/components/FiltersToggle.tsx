'use client'
// No celular, os seletores de filtro ficam guardados atrás de "Mais filtros" para a lista aparecer
// logo; o botão diz quantos estão ativos. Mostra e esconde o elemento logo depois dele (a linha de
// seletores). No computador o botão some e os seletores ficam sempre à vista (globals.css).
import { useRef, useState } from 'react'

export function activeFilters<T extends Record<string, unknown>>(filters: T, empty: T): number {
  return Object.keys(empty).filter(k => k !== 'query' && filters[k] !== empty[k]).length
}

export default function FiltersToggle({ active }: { active: number }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  function toggle() {
    const next = !open
    setOpen(next)
    ref.current?.nextElementSibling?.classList.toggle('filters-open', next)
  }
  return (
    <button ref={ref} type="button" className="btn btn-sm btn-ghost filters-toggle" aria-expanded={open} onClick={toggle}>
      {open ? 'Esconder filtros' : `Mais filtros${active ? ` (${active} ativo${active > 1 ? 's' : ''})` : ''}`}
    </button>
  )
}
