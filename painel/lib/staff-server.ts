// A academia pelo id, se a conta logada pode abrir o painel dela (gerente, recepção ou super-admin).
import 'server-only'
import { getMe } from './session.ts'
import type { Gym } from './bff.ts'

export async function staffGym(gymId: string): Promise<Gym | null> {
  const me = await getMe()
  return me?.gyms.find(g => g.id === gymId) || null
}
