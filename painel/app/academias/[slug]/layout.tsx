import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getMe } from '@/lib/session.ts'
import { ROLE } from '@/lib/labels.ts'
import { brandOr, inkFor } from '@/lib/color.ts'
import SideNav from '@/components/SideNav.tsx'
import LogoutButton from '@/components/LogoutButton.tsx'
import { GymProvider } from '@/components/GymContext.tsx'
import RoleGate from '@/components/RoleGate.tsx'
import SidePanel from '@/components/SidePanel.tsx'

export default async function GymLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const me = await getMe()
  if (!me) redirect('/login/academias')
  const gym = me.gyms.find(g => g.slug === slug)
  if (!gym) redirect('/academias')

  const brand = brandOr(gym.brand?.primary, '#d4ff3a')
  const base = `/academias/${gym.slug}`
  // A manutenção só cuida dos aparelhos: o menu dela tem uma tela, e RoleGate a leva para lá.
  const items = gym.role === 'maintenance' ? [{ href: `${base}/manutencao`, label: 'Manutenção' }] : [
    { href: base, label: 'Visão geral' },
    { href: `${base}/alunos`, label: 'Alunos' },
    { href: `${base}/mensalidades`, label: 'Mensalidades' },
    { href: `${base}/catraca`, label: 'Catraca' },
    { href: `${base}/planos`, label: 'Planos' },
    { href: `${base}/equipamentos`, label: 'Equipamentos' },
    { href: `${base}/manutencao`, label: 'Manutenção' },
    { href: `${base}/contrato`, label: 'Contrato' },
    // A equipe é coisa do gerente: a recepção não vê nem convida ninguém.
    ...(gym.role === 'reception' ? [] : [{ href: `${base}/equipe`, label: 'Equipe' }])
  ]

  return (
    <div className="shell" style={{ ['--brand' as string]: brand, ['--brand-ink' as string]: inkFor(brand) }}>
      <SidePanel head={
        <div className="side-gym">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="logo">{gym.logoUrl ? <img src={gym.logoUrl} alt="" /> : gym.name.slice(0, 1).toUpperCase()}</span>
          <div><strong>{gym.name}</strong><span className="eyebrow">{ROLE[gym.role] || gym.role}</span></div>
        </div>
      }>
        <SideNav items={items} />
        <div className="side-foot">
          {(me.gyms.length > 1 || me.user.admin) && <Link className="who" href={me.user.admin ? '/admin' : '/academias'}>← {me.user.admin ? 'Central CorpoFit' : 'Trocar de academia'}</Link>}
          <p className="who">Logado como <b>{me.user.name}</b></p>
          <LogoutButton to="/login/academias" />
        </div>
      </SidePanel>
      <main className="main">
        <GymProvider value={{ id: gym.id, slug: gym.slug, name: gym.name, role: gym.role, logoUrl: gym.logoUrl || '', brand: { primary: gym.brand?.primary, accent: gym.brand?.accent } }}><RoleGate role={gym.role} home={`${base}/manutencao`}>{children}</RoleGate></GymProvider>
      </main>
    </div>
  )
}
