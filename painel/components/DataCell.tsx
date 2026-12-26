'use client'
// Fim do contrato de uma academia (Acordo de Tratamento de Dados, Cláusula 9): exportar tudo e,
// com a academia pausada, apagar tudo. Só o super-admin vê.
import { useState } from 'react'

type Props = { gym: { id: string; slug: string; name: string; status: string }; onChange: (msg: string) => void; onError: (msg: string) => void }

export default function DataCell({ gym, onChange, onError }: Props) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [accounts, setAccounts] = useState(true)
  const [busy, setBusy] = useState(false)
  const paused = gym.status === 'paused'

  async function erase() {
    if (!window.confirm(`Apagar ${gym.name} para sempre? Isso não tem volta. Exporte os dados antes, se a academia pediu uma cópia.`)) return
    setBusy(true)
    try {
      const res = await fetch(`/api/academia-dados/${encodeURIComponent(gym.id)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: typed, removeAccounts: accounts })
      })
      const out = await res.json().catch(() => ({})) as { error?: string; removedAccounts?: number; files?: number; filesError?: string }
      if (!res.ok) throw new Error(out.error || 'Não deu para apagar.')
      const contas = out.removedAccounts ? `, ${out.removedAccounts} contas de aluno` : ''
      const arquivos = out.filesError ? ` Os arquivos do logo e do APK não foram todos apagados (${out.filesError}); apague no Blob da Vercel.` : ` ${out.files || 0} arquivos apagados.`
      setOpen(false); setTyped('')
      onChange(`${gym.name} foi apagada${contas}.${arquivos} Guarde esta data para a declaração de eliminação.`)
    } catch (e) { onError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, width: '100%', marginTop: 6 }}>
      <span className="sub" style={{ marginRight: 4 }}>Dados:</span>
      <a className="btn btn-sm" href={`/api/academia-dados/${encodeURIComponent(gym.id)}`} download>Exportar tudo (JSON)</a>
      {paused
        ? <button type="button" className="btn btn-sm btn-ghost" style={{ color: 'var(--bad)' }} onClick={() => setOpen(o => !o)}>Apagar academia</button>
        : <span className="sub">Para apagar, pause a academia antes.</span>}
      {open && paused && (
        <div className="card" style={{ width: '100%', marginTop: 8, borderColor: 'var(--bad)' }}>
          <p style={{ marginTop: 0 }}><strong>Apagar {gym.name} e tudo dela:</strong> cadastro, equipe, alunos, mensalidades, entradas, planos, aparelhos, contrato e aceites, logo e APKs.</p>
          <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 12 }}>
            <input type="checkbox" checked={accounts} onChange={e => setAccounts(e.target.checked)} />
            <span>Apagar também as contas de app dos alunos, com os treinos. Ficam de fora quem também é aluno de outra academia, quem é da equipe de alguma academia e os administradores.</span>
          </label>
          <div className="field">
            <label htmlFor={`erase-${gym.id}`}>Digite {gym.slug} para confirmar</label>
            <input id={`erase-${gym.id}`} className="input" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" />
          </div>
          <button type="button" className="btn" style={{ background: 'var(--bad)', color: '#fff', borderColor: 'var(--bad)' }} disabled={busy || typed.trim() !== gym.slug} onClick={erase}>
            {busy ? 'Apagando…' : 'Apagar para sempre'}
          </button>
        </div>
      )}
    </div>
  )
}
