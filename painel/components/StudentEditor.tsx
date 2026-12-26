'use client'
// Editar um aluno já matriculado: nome, e-mail, telefone, nascimento (com responsável, se menor) e
// plano. O plano vai pela rota própria, que também ajusta o valor do débito automático.
import { useState, type FormEvent } from 'react'
import CpfField from '@/components/CpfField.tsx'
import AddressFields from '@/components/AddressFields.tsx'
import type { Plan, Student } from '@/lib/types.ts'
import { isMinorBirth } from '@/lib/minor.ts'
import { formatBRL } from '@/lib/money.ts'
import type { useGymPost } from '@/components/GymContext.tsx'

type Post = ReturnType<typeof useGymPost>
type Props = { student: Student; plans: Plan[]; post: Post; onDone: (notice: string) => Promise<void>; onCancel: () => void }

export default function StudentEditor({ student, plans, post, onDone, onCancel }: Props) {
  const [f, setF] = useState({
    name: student.name, email: student.email, cpf: student.cpf || '', phone: student.phone || '',
    cep: student.cep || '', street: student.street || '', number: student.number || '', complement: student.complement || '', city: student.city || '', state: student.state || '', birthDate: student.birthDate || '',
    guardianName: student.guardian?.name || '', guardianEmail: student.guardian?.email || '', planName: student.planName || ''
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const minor = isMinorBirth(f.birthDate)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const id = (k: string) => `ed-${student.id}-${k}`

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await post('/api/academia/alunos/editar', { id: student.id, name: f.name, email: f.email, cpf: f.cpf, phone: f.phone, cep: f.cep, street: f.street, number: f.number, complement: f.complement, city: f.city, state: f.state, birthDate: f.birthDate, ...(minor ? { guardianName: f.guardianName, guardianEmail: f.guardianEmail } : {}) })
      let debitUpdated = false
      if (f.planName !== (student.planName || '')) debitUpdated = (await post<{ debitUpdated: boolean }>('/api/academia/alunos/plano', { id: student.id, planName: f.planName })).debitUpdated
      const emailChanged = f.email.trim().toLowerCase() !== student.email
      await onDone([
        `${f.name.trim()} salvo.`,
        debitUpdated ? 'O débito automático passa a cobrar o novo valor a partir da próxima cobrança.' : '',
        emailChanged ? 'O e-mail mudou: no app, o aluno passa a entrar com o e-mail novo (se já tinha conta com o antigo, peça para ele trocar o e-mail nas configurações da conta).' : ''
      ].filter(Boolean).join(' '))
    } catch (err) { setError((err as Error).message); setBusy(false) }
  }

  return (
    <form onSubmit={save} className="card" style={{ width: '100%', marginTop: 8 }} aria-label={`Editar ${student.name}`}>
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      <div className="grid grid-2" style={{ gap: 12 }}>
        <div className="field"><label htmlFor={id('name')}>Nome</label><input id={id('name')} className="input" required maxLength={80} value={f.name} onChange={set('name')} /></div>
        <CpfField id={id('cpf')} value={f.cpf} onChange={v => setF(x => ({ ...x, cpf: v }))} />
        <div className="field"><label htmlFor={id('email')}>E-mail (o mesmo do app)</label><input id={id('email')} className="input" type="email" required maxLength={120} value={f.email} onChange={set('email')} /></div>
        <div className="field"><label htmlFor={id('phone')}>Telefone</label><input id={id('phone')} className="input" maxLength={30} value={f.phone} onChange={set('phone')} /></div>
        <AddressFields prefix={id('end')} value={f} onChange={v => setF(x => ({ ...x, ...v }))} />
        <div className="field"><label htmlFor={id('birth')}>Data de nascimento</label><input id={id('birth')} className="input" type="date" value={f.birthDate} onChange={set('birthDate')} /></div>
        {minor && <>
          <div className="field"><label htmlFor={id('gname')}>Nome do responsável</label><input id={id('gname')} className="input" required maxLength={80} value={f.guardianName} onChange={set('guardianName')} /></div>
          <div className="field"><label htmlFor={id('gemail')}>E-mail do responsável</label><input id={id('gemail')} className="input" type="email" required maxLength={120} value={f.guardianEmail} onChange={set('guardianEmail')} /></div>
        </>}
        <div className="field">
          <label htmlFor={id('plan')}>Plano</label>
          <select id={id('plan')} className="select" value={f.planName} onChange={set('planName')}>
            <option value="">Sem plano</option>
            {plans.map(p => <option key={p.id} value={p.name}>{p.name} · {formatBRL(p.priceCents)}</option>)}
            {f.planName && !plans.some(p => p.name === f.planName) && <option value={f.planName}>{f.planName} (inativo)</option>}
          </select>
        </div>
      </div>
      <div className="actions" style={{ display: 'flex', gap: 8 }}>
        <button className="btn btn-sm btn-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={onCancel} disabled={busy}>Cancelar</button>
      </div>
    </form>
  )
}
