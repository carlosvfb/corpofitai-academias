'use client'
// A academia aberta no painel e o papel de quem está logado nela, para as telas da seção.
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { call, gymQuery } from '@/lib/client.ts'

export type GymInfo = { id: string; slug: string; name: string; role: string; logoUrl?: string; brand?: { primary?: string; accent?: string } }

const Ctx = createContext<GymInfo | null>(null)

export function GymProvider({ value, children }: { value: GymInfo; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useGym(): GymInfo {
  const gym = useContext(Ctx)
  if (!gym) throw new Error('useGym fora do painel da academia')
  return gym
}

// Carrega uma rota /api/academia/... da academia aberta. `extra` vai depois do ?gym=.
export function useGymData<T>(path: string, extra = '') {
  const { slug } = useGym()
  const url = path + gymQuery(slug) + extra
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    try { setData(await call<T>(url)); setError('') } catch (e) { setError((e as Error).message) }
  }, [url])
  useEffect(() => { reload() }, [reload])
  return { data, error, setError, reload }
}

// POST numa rota da academia aberta.
export function useGymPost() {
  const { slug } = useGym()
  return <T = Record<string, unknown>>(path: string, body: unknown) => call<T>(path + gymQuery(slug), body)
}
