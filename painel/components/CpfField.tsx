'use client'
// O campo de CPF: máscara enquanto digita e aviso quando o número não fecha.
import { formatCpf, isValidCpf, cpfDigits } from '@/lib/cpf.ts'

export default function CpfField({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const done = cpfDigits(value).length === 11
  const bad = done && !isValidCpf(value)
  return (
    <div className="field">
      <label htmlFor={id}>CPF (identifica o aluno no contrato)</label>
      <input id={id} className="input" required inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" value={formatCpf(value)}
        onChange={e => onChange(cpfDigits(e.target.value))} aria-invalid={bad} pattern="\d{3}\.\d{3}\.\d{3}-\d{2}"
        onInvalid={e => (e.target as HTMLInputElement).setCustomValidity('Digite os 11 números do CPF')} onInput={e => (e.target as HTMLInputElement).setCustomValidity('')} />
      {bad && <small style={{ color: 'var(--bad, #e5484d)' }}>CPF inválido: confira os números.</small>}
    </div>
  )
}
