import type { Metadata } from 'next'
import LoginScreen from '@/components/LoginScreen.tsx'

export const metadata: Metadata = { title: 'Entrar · Administrador' }

export default function LoginAdmin() {
  return <LoginScreen kind="admin" />
}
