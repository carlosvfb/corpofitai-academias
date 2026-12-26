// The health data choice (LGPD art. 11): specific, highlighted, separate from the contract, and
// free to refuse. Refusing keeps the app working; only weigh-ins, measurements, photos and the
// health apps stay off, and the Coach never sees them.
export const HEALTH_TEXT = 'Peso, medidas, fotos de progresso, frequência cardíaca e o que vier dos apps de saúde do celular (Health Connect ou Saúde da Apple). Ficam guardados no servidor do sistema da academia e, se a academia tiver o Coach com IA, vão para ele montar e ajustar os seus treinos. Você pode mudar essa escolha quando quiser em Ajustes, Dados de saúde.'

export default function HealthChoice({ value, onChange, minor }) {
  const option = (v, title, sub) => (
    <button type="button" onClick={() => onChange(v)} aria-pressed={value === v}
      style={{ textAlign: 'left', padding: '12px 14px', borderRadius: 12, cursor: 'pointer', fontSize: '1rem', color: 'var(--label)',
        border: value === v ? '2px solid var(--acc)' : '1px solid var(--sep)', background: value === v ? 'var(--surface-3, var(--surface-2))' : 'var(--surface-2)' }}>
      <strong>{title}</strong><div style={{ color: 'var(--label-2)', fontSize: '.875rem', marginTop: 2 }}>{sub}</div>
    </button>
  )
  return (
    <div style={{ display: 'grid', gap: 10, padding: 14, borderRadius: 14, border: '2px solid var(--acc)', background: 'var(--surface-2)' }}>
      <strong style={{ fontSize: '1.0625rem' }}>Dados de saúde</strong>
      <span style={{ fontSize: '1rem', lineHeight: 1.5 }}>{HEALTH_TEXT}</span>
      {option(true, minor ? 'Autorizo o uso dos dados de saúde dele' : 'Autorizo o uso dos meus dados de saúde', 'Peso, medidas, fotos e apps de saúde ficam ligados.')}
      {option(false, 'Não autorizo', 'O app funciona normalmente, sem essas partes.')}
    </div>
  )
}
