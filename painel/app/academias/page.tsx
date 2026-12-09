import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getMe } from '@/lib/session.ts'
import { GYM_STATUS, ROLE } from '@/lib/labels.ts'
import LogoutButton from '@/components/LogoutButton.tsx'

export const metadata: Metadata = { title: 'Suas academias' }

export default async function MinhasAcademias() {
  const me = await getMe()
  if (!me) redirect('/login/academias')
  if (me.gyms.length === 1 && !me.user.admin) redirect(`/academias/${me.gyms[0].slug}`)
  return (
    <main className="main" style={{ maxWidth: 1100, margin: '0 auto' }}>
      <header className="page-head">
        <div><p className="eyebrow">Olá, {me.user.name}</p><h1 className="display">Suas academias</h1></div>
        <div style={{ display: 'flex', gap: 10 }}>
          {me.user.admin && <Link className="btn btn-sm" style={{ display: 'inline-grid', placeItems: 'center' }} href="/admin">Central</Link>}
          <LogoutButton to="/login/academias" />
        </div>
      </header>
      {me.gyms.length === 0
        ? <p className="empty">Esta conta ainda não faz parte da equipe de nenhuma academia.</p>
        : (
          <div className="gym-cards">
            {me.gyms.map(g => (
              <Link key={g.id} href={`/academias/${g.slug}`} className="card gym-card" style={{ ['--card-brand' as string]: g.brand?.primary }}>
                <span className="eyebrow">{ROLE[g.role] || g.role}</span>
                <div className="display" style={{ fontSize: 34, margin: '8px 0 4px' }}>{g.name}</div>
                <span className="muted">{g.city || 'Sem cidade'} · {GYM_STATUS[g.status] || g.status}</span>
              </Link>
            ))}
          </div>
        )}
    </main>
  )
}
