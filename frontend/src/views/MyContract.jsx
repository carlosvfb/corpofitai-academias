// Settings → Ver contrato, gym apps only: the contract in force with the student's own data (name,
// CPF, address, phone, e-mail, filled in by the server), and which version they accepted and when.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useGymBrand } from '../lib/use-gym-brand.js'
import { viewContract } from '../lib/gym-contract.js'
import { contractParts } from '../components/ContractScreen.jsx'
import { Button } from '../components/ui.jsx'

const when = ms => new Date(ms).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })

export default function MyContract() {
  const nav = useNavigate()
  const brand = useGymBrand()
  const [state, setState] = useState(null)

  useEffect(() => {
    let alive = true
    viewContract(api, brand?.slug).then(out => { if (alive) setState(out) })
    return () => { alive = false }
  }, [brand?.slug])

  const c = state && typeof state === 'object' ? state : null
  return (
    <div className="page" style={{ padding: 'calc(env(safe-area-inset-top) + 16px) 20px 40px', display: 'grid', gap: 14 }}>
      <Button variant="plain" onClick={() => nav(-1)}>Voltar</Button>
      <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Contrato{c?.gymName ? ` de ${c.gymName}` : ''}</h1>
      {!state && <p style={{ margin: 0 }}>Carregando…</p>}
      {state === 'none' && <p style={{ margin: 0 }}>A academia ainda não tem contrato no app.</p>}
      {state === 'not-student' && <p style={{ margin: 0 }}>Esta conta não é de um aluno desta academia.</p>}
      {state === 'error' && <p style={{ margin: 0 }}>Não deu para abrir o contrato agora. Confira a internet e tente de novo.</p>}
      {c && (
        <>
          <p style={{ margin: 0, color: 'var(--label-2)' }}>
            Versão {c.version}{c.updatedAt ? `, de ${when(c.updatedAt)}` : ''}.{' '}
            {c.acceptedVersion === c.version && c.acceptedAt ? `Você aceitou em ${when(c.acceptedAt)}.` : c.acceptedVersion ? `Você aceitou a versão ${c.acceptedVersion}; esta é mais nova.` : ''}
          </p>
          <div aria-label="Texto do contrato" tabIndex={0}
            style={{ whiteSpace: 'pre-wrap', fontSize: 'max(1rem, 16px)', lineHeight: 1.55, padding: 16, borderRadius: 14, background: 'var(--surface-2)', border: '1px solid var(--sep)', color: 'var(--label)' }}>
            {contractParts(c.text).map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
          </div>
          <p style={{ margin: 0, color: 'var(--label-2)', fontSize: '.875rem' }}>Algum dado seu está errado no contrato? Peça para a recepção corrigir o seu cadastro.</p>
        </>
      )}
    </div>
  )
}
