import type { Metadata } from 'next'
import { Big_Shoulders, Manrope } from 'next/font/google'
import './globals.css'

const display = Big_Shoulders({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-display' })
const body = Manrope({ subsets: ['latin'], variable: '--font-body' })

export const metadata: Metadata = {
  title: { default: 'CorpoFit AI · Painel', template: '%s · CorpoFit AI' },
  description: 'Painel das academias e do administrador CorpoFit AI.',
  robots: { index: false, follow: false }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  )
}
