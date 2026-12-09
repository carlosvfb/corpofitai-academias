import { type ReactNode } from 'react'

export default function PageHead({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div><p className="eyebrow">{eyebrow}</p><h1 className="display">{title}</h1></div>
      {children}
    </header>
  )
}

export function Notices({ error, notice }: { error?: string; notice?: string }) {
  return (
    <>
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      {notice && <p role="status" className="notice notice-ok">{notice}</p>}
    </>
  )
}

// `small` para valores longos, como dinheiro, que não cabem no número grande.
export function Stat({ label, value, hint, small = false }: { label: string; value: ReactNode; hint?: string; small?: boolean }) {
  return (
    <div className="card stat">
      <span className="eyebrow">{label}</span>
      <div className={small ? 'value value-sm' : 'value'}>{value}</div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  )
}
