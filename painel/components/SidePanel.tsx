'use client'
// A lateral do painel. No computador fica fixa à esquerda; no celular (até 920 px) vira uma barra no
// topo com a academia e o botão Menu, que abre a lista de páginas por cima da tela e fecha sozinho
// ao trocar de página.
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

export default function SidePanel({ head, children }: { head: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const path = usePathname()
  useEffect(() => { setOpen(false) }, [path])
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('menu-open')
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('menu-open') }
  }, [open])
  return (
    <aside className={`side${open ? ' side-open' : ''}`}>
      <div className="side-top">
        {head}
        <button type="button" className="btn btn-sm side-toggle" aria-expanded={open} aria-controls="side-menu" onClick={() => setOpen(o => !o)}>
          {open ? 'Fechar' : 'Menu'}
        </button>
      </div>
      <div id="side-menu" className="side-menu">{children}</div>
    </aside>
  )
}
