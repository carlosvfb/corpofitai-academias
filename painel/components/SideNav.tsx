'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export type NavItem = { href: string; label: string }

export default function SideNav({ items }: { items: NavItem[] }) {
  const path = usePathname()
  // O item mais específico que casa com a página atual fica marcado.
  const active = items
    .filter(i => path === i.href || path.startsWith(i.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href
  return (
    <nav className="nav" aria-label="Seções">
      {items.map((item, i) => (
        <Link key={item.href} href={item.href} aria-current={item.href === active ? 'page' : undefined}>
          <span className="num">{String(i + 1).padStart(2, '0')}</span>{item.label}
        </Link>
      ))}
    </nav>
  )
}
