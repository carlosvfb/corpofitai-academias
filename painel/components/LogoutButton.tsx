'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LogoutButton({ to }: { to: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  async function logout() {
    setBusy(true)
    await fetch('/api/sessao', { method: 'DELETE' }).catch(() => null)
    router.replace(to)
    router.refresh()
  }
  return <button className="btn btn-ghost btn-sm" onClick={logout} disabled={busy}>{busy ? 'Saindo…' : 'Sair'}</button>
}
