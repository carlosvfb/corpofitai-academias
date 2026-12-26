// O lado servidor do APK por academia: quem pode (só o super-admin), qual academia, e o registro na API.
import 'server-only'
import { apiFetch, getMe, readApiSession } from './session.ts'
import type { ApkRecord } from './apk.ts'
import type { GymDoc } from './gym-docs.ts'

export type AdminGym = { id: string; slug: string; name: string; logoUrl?: string; apk?: ApkRecord | null; documents?: GymDoc[] }

/** O Blob está ligado a este projeto? Sem ele não há onde guardar o APK. */
export const blobConfigured = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)

/** A sessão da API, se quem chamou é admin do servidor; null em qualquer outro caso. */
export async function adminSession(): Promise<string | null> {
  const session = await readApiSession()
  if (!session) return null
  const me = await getMe()
  return me?.user.admin ? session : null
}

/** A academia pelo id, lida do cadastro do super-admin (a fonte é sempre a API). */
export async function findAdminGym(session: string, gymId: string): Promise<AdminGym | null> {
  const res = await apiFetch('/api/admin/academias', { session })
  if (!res.ok) return null
  const { gyms } = await res.json() as { gyms: AdminGym[] }
  return gyms.find(g => g.id === gymId) || null
}

/** Grava (ou apaga, com null) o registro do APK. Devolve o registro anterior, para apagar o arquivo dele. */
export async function saveApkRecord(session: string, gymId: string, apk: Omit<ApkRecord, 'uploadedAt' | 'uploadedBy'> | null) {
  const res = await apiFetch('/api/admin/academias/apk', { method: 'POST', session, body: JSON.stringify({ id: gymId, apk }) })
  const body = await res.json().catch(() => ({})) as { error?: string; gym?: AdminGym; previous?: ApkRecord | null }
  if (!res.ok) return { ok: false as const, status: res.status, error: body.error || 'A API recusou o registro do APK.' }
  return { ok: true as const, gym: body.gym as AdminGym, previous: body.previous || null }
}

/** Atualiza campos da academia na API (ex.: o endereço do logo). A API valida tudo de novo. */
export async function updateGym(session: string, gymId: string, patch: Record<string, unknown>) {
  const res = await apiFetch('/api/admin/academias/update', { method: 'POST', session, body: JSON.stringify({ ...patch, id: gymId }) })
  const body = await res.json().catch(() => ({})) as { error?: string; gym?: AdminGym }
  if (!res.ok) return { ok: false as const, status: res.status, error: body.error || 'A API recusou a alteração da academia.' }
  return { ok: true as const, gym: body.gym as AdminGym }
}
