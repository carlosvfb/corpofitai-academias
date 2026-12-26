'use client'
// O endereço do aluno, para a qualificação do CONTRATANTE no contrato: CEP, rua, número,
// complemento, cidade e UF.
export type Address = { cep: string; street: string; number: string; complement: string; city: string; state: string }
export const EMPTY_ADDRESS: Address = { cep: '', street: '', number: '', complement: '', city: '', state: '' }
export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO']

const cepMask = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 8); return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d }

export default function AddressFields({ prefix, value, onChange }: { prefix: string; value: Address; onChange: (v: Address) => void }) {
  const set = (k: keyof Address, v: string) => onChange({ ...value, [k]: v })
  const id = (k: string) => `${prefix}-${k}`
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '0 10px' }}>
      <div className="field" style={{ gridColumn: 'span 2' }}><label htmlFor={id('cep')}>CEP</label>
        <input id={id('cep')} className="input" required inputMode="numeric" placeholder="70000-000" pattern="\d{5}-\d{3}" value={cepMask(value.cep)} onChange={e => set('cep', e.target.value.replace(/\D/g, '').slice(0, 8))} /></div>
      <div className="field" style={{ gridColumn: 'span 4' }}><label htmlFor={id('street')}>Endereço (rua, quadra…)</label>
        <input id={id('street')} className="input" required maxLength={120} placeholder="Rua Modelo" value={value.street} onChange={e => set('street', e.target.value)} /></div>
      <div className="field" style={{ gridColumn: 'span 2' }}><label htmlFor={id('number')}>Número</label>
        <input id={id('number')} className="input" required maxLength={10} placeholder="200" value={value.number} onChange={e => set('number', e.target.value)} /></div>
      <div className="field" style={{ gridColumn: 'span 4' }}><label htmlFor={id('complement')}>Complemento (opcional)</label>
        <input id={id('complement')} className="input" maxLength={60} placeholder="apto 101" value={value.complement} onChange={e => set('complement', e.target.value)} /></div>
      <div className="field" style={{ gridColumn: 'span 4' }}><label htmlFor={id('city')}>Cidade</label>
        <input id={id('city')} className="input" required maxLength={60} placeholder="Brasília" value={value.city} onChange={e => set('city', e.target.value)} /></div>
      <div className="field" style={{ gridColumn: 'span 2' }}><label htmlFor={id('state')}>UF</label>
        <select id={id('state')} className="select" required value={value.state} onChange={e => set('state', e.target.value)}>
          <option value="">–</option>
          {UFS.map(u => <option key={u} value={u}>{u}</option>)}
        </select></div>
    </div>
  )
}
