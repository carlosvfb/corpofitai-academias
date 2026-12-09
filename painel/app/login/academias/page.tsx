import type { Metadata } from 'next'
import LoginScreen from '@/components/LoginScreen.tsx'

export const metadata: Metadata = { title: 'Entrar · Academia' }

export default function LoginAcademias() {
  return <LoginScreen kind="academias" />
}
