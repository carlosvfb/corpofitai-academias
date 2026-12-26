'use client'
// Tela de login compartilhada por /login/academias e /login/admin. Quem decide se a conta pode
// entrar é o servidor do painel (app/api/sessao), não esta tela.
import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import FirstAccessForm from '@/components/FirstAccessForm.tsx'

type Props = { kind: 'academias' | 'admin' }

const COPY = {
  academias: {
    accent: 'var(--volt)',
    eyebrow: 'Área da academia',
    headline: <>Bom treino<br />começa na <em>recepção.</em></>,
    lede: 'Entre com a conta que o gerente cadastrou na equipe. Primeira vez? Toque em Primeiro acesso e crie sua senha com o e-mail do convite.',
    title: 'Entrar',
    other: { href: '/login/admin', label: 'Sou administrador CorpoFit' }
  },
  admin: {
    accent: 'var(--ember)',
    eyebrow: 'Central CorpoFit AI',
    headline: <>Todas as<br />academias,<br /><em>um painel.</em></>,
    lede: 'Acesso restrito aos administradores da plataforma.',
    title: 'Administrador',
    other: { href: '/login/academias', label: 'Sou da equipe de uma academia' }
  }
} as const

export default function LoginScreen({ kind }: Props) {
  const copy = COPY[kind]
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [first, setFirst] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const res = await fetch('/api/sessao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, kind })
      })
      const data = await res.json().catch(() => ({})) as { redirect?: string; error?: string }
      if (!res.ok || !data.redirect) throw new Error(data.error || 'Não foi possível entrar.')
      router.replace(data.redirect)
      router.refresh()
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="gate" style={{ ['--accent' as string]: copy.accent, ['--brand' as string]: copy.accent }}>
      <section className="poster">
        <Link href="/" className="brandmark"><span className="dot">C</span> CORPOFIT AI</Link>
        <div>
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1 className="display">{copy.headline}</h1>
          <p className="lede">{copy.lede}</p>
        </div>
        <div className="ticker"><span className="chip">Conexão protegida · sessão só neste navegador</span></div>
      </section>
      <section className="gate-form">
        {first && kind === 'academias' ? <FirstAccessForm onBack={() => setFirst(false)} /> : (
        <form className="card-login" onSubmit={submit}>
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2 className="display">{copy.title}</h2>
          <p className="muted">Use seu nome ou e-mail e a senha.</p>
          {error && <p role="alert" className="notice notice-error">{error}</p>}
          <div className="field">
            <label htmlFor="identifier">Nome ou e-mail</label>
            <input id="identifier" className="input" autoComplete="username" required maxLength={300}
              value={identifier} onChange={e => setIdentifier(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="password">Senha</label>
            <input id="password" className="input" type="password" autoComplete="current-password" required
              value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
          {kind === 'academias' && <button type="button" className="btn btn-block" style={{ marginTop: 10 }} onClick={() => setFirst(true)}>Primeiro acesso</button>}
          <p className="switch"><Link href={copy.other.href}>{copy.other.label}</Link></p>
        </form>
        )}
      </section>
    </main>
  )
}
