// The guardian's confirmation, for a student under 18 (LGPD art. 14): on the student's phone, the
// mother, father or legal guardian writes their name, says who they are and confirms.
import { RELATIONS } from '../lib/gym-contract.js'
import { Check } from './ui.jsx'

export default function GuardianFields({ value, onChange, studentName, expected }) {
  const g = value || { name: '', relation: '', confirm: false }
  const set = patch => onChange({ ...g, ...patch })
  const field = { width: '100%', boxSizing: 'border-box', padding: '12px 14px', borderRadius: 12, border: '1px solid var(--sep)', background: 'var(--surface-2)', color: 'var(--label)', fontSize: '1rem' }
  return (
    <div style={{ display: 'grid', gap: 10, padding: 14, borderRadius: 14, border: '1px solid var(--orange, #ff9f0a)', background: 'var(--surface-2)' }}>
      <strong>Aluno menor de idade</strong>
      <span style={{ color: 'var(--label-2)', fontSize: '.9375rem' }}>
        Esta parte é para o responsável{expected ? ` (a academia cadastrou ${expected})` : ''}. Peça a ele para preencher e confirmar aqui, neste aparelho.
      </span>
      <label style={{ display: 'grid', gap: 6 }}>
        <span>Nome completo do responsável</span>
        <input style={field} value={g.name} maxLength={80} autoComplete="name" onChange={e => set({ name: e.target.value })} />
      </label>
      <label style={{ display: 'grid', gap: 6 }}>
        <span>Quem é</span>
        <select style={field} value={g.relation} onChange={e => set({ relation: e.target.value })}>
          <option value="">Escolha</option>
          {RELATIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Check checked={g.confirm === true} onChange={v => set({ confirm: v })} label="Confirmo que sou o responsável legal" />
        <span onClick={() => set({ confirm: !g.confirm })}>Sou o responsável legal por {studentName || 'este aluno'} e decido por ele</span>
      </div>
    </div>
  )
}
