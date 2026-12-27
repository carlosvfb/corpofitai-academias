'use client'
// A manutenção só abre a tela de manutenção: qualquer outra página da academia leva para lá (a API
// recusa os dados das outras de qualquer jeito). As outras funções passam direto.
import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

export default function RoleGate({ role, home, children }: { role: string; home: string; children: React.ReactNode }) {
  const path = usePathname()
  const router = useRouter()
  const blocked = role === 'maintenance' && !path.startsWith(home)
  useEffect(() => { if (blocked) router.replace(home) }, [blocked, home, router])
  return blocked ? null : <>{children}</>
}
