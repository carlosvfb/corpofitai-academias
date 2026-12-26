'use client'
// Primeiro acesso da equipe (recepção e gerente) em /login/academias: quem o gerente convidou em
// Equipe cria a senha com o mesmo e-mail e já entra no painel da academia.
import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { firstAccessProblem, PASSWORD_MIN } from '@/lib/first-access.ts'

export default function FirstAccessForm({ onBack }: { onBack: () => void }) {
  const router = useRouter()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    const problem = firstAccessProblem(form)
    if (problem) { setError(problem); return }
    setBusy(true); setError('')
    try {
      const res = await fetch('/api/sessao/primeiro-acesso', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const data = await res.json().catch(() => ({})) as { redirect?: string; error?: string }
      if (!res.ok || !data.redirect) throw new Error(data.error || 'Não foi possível criar a conta.')
      router.replace(data.redirect)
      router.refresh()
    } catch (err) { setError((err as Error).message); setBusy(false) }
  }

  return (
    <form className="card-login" onSubmit={submit}>
      <p className="eyebrow">Área da academia</p>
      <h2 className="display">Primeiro acesso</h2>
      <p className="muted">Para a recepção e o gerente que foram convidados em Equipe. Use o e-mail do convite e crie sua senha.</p>
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      <div className="field"><label htmlFor="fa-name">Seu nome</label><input id="fa-name" className="input" autoComplete="name" required maxLength={40} value={form.name} onChange={set('name')} /></div>
      <div className="field"><label htmlFor="fa-email">E-mail do convite</label><input id="fa-email" className="input" type="email" autoComplete="email" required maxLength={120} value={form.email} onChange={set('email')} /></div>
      <div className="field"><label htmlFor="fa-pw">Crie uma senha</label><input id="fa-pw" className="input" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN} value={form.password} onChange={set('password')} /></div>
      <div className="field"><label htmlFor="fa-pw2">Repita a senha</label><input id="fa-pw2" className="input" type="password" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} /></div>
      <p className="muted" style={{ fontSize: 13, marginTop: -6 }}>Pelo menos {PASSWORD_MIN} caracteres. Você entra depois com esse e-mail e essa senha.</p>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Criando…' : 'Criar senha e entrar'}</button>
      <p className="switch"><button type="button" className="linklike" onClick={onBack}>Já tenho senha: entrar</button></p>
    </form>
  )
}
