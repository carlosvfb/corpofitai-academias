import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getMe } from '@/lib/session.ts'
import SideNav from '@/components/SideNav.tsx'
import LogoutButton from '@/components/LogoutButton.tsx'
import SidePanel from '@/components/SidePanel.tsx'

export const metadata: Metadata = { title: 'Administrador' }

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe()
  if (!me || !me.user.admin) redirect('/login/admin')
  return (
    <div className="shell" style={{ ['--brand' as string]: 'var(--ember)' }}>
      <SidePanel head={
        <div className="side-gym">
          <span className="logo">C</span>
          <div><strong>CorpoFit AI</strong><span className="eyebrow">Central</span></div>
        </div>
      }>
        <SideNav items={[{ href: '/admin', label: 'Academias' }]} />
        <div className="side-foot">
          <p className="who">Logado como <b>{me.user.name}</b></p>
          <LogoutButton to="/login/admin" />
        </div>
      </SidePanel>
      <main className="main">{children}</main>
    </div>
  )
}
