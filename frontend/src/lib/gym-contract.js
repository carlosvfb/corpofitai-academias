// The gym's contract with the student (api/gyms/contract.js). The gym writes it in the panel; the
// student reads it and accepts it in the app, at first access and again for every new version.
// Beside it, the separate choice about health data (LGPD art. 11): weigh-ins, measurements, photos,
// heart rate and the health apps. A minor's guardian makes both choices (LGPD art. 14).
// A failed check never locks the student out: offline, or with the server down, the app opens and
// asks again next time. The server is the one that records each decision.
import { setConsentBlockedModules } from './modules.js'

const path = slug => `/api/academia/meu-contrato?gym=${encodeURIComponent(slug)}`
const KEY = 'gym_health_consent_v1'
// What a refused (or not yet given) health consent switches off in the app.
export const HEALTH_MODULES = ['body', 'health']
export const RELATIONS = [['mae', 'Mãe'], ['pai', 'Pai'], ['responsavel', 'Responsável legal']]

/** The last answer this phone knows: { granted: true|false|null, minor, guardianName } or null. */
export function rememberedHealth() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : null } catch { return null }
}

/** Keeps the answer for the next start (also offline) and switches the health modules to match. */
export function applyHealth(state) {
  try {
    if (state) localStorage.setItem(KEY, JSON.stringify({ granted: state.granted ?? null, minor: !!state.minor, guardianName: state.guardianName || '' }))
    else localStorage.removeItem(KEY)
  } catch { /* private mode: the modules still follow this session */ }
  setConsentBlockedModules(state && state.granted !== true ? HEALTH_MODULES : [])
}

/** At start, before the server answers: what this phone last knew. */
export function applyRememberedHealth() {
  const r = rememberedHealth()
  setConsentBlockedModules(r && r.granted !== true ? HEALTH_MODULES : [])
}

function cleanAnswer(out) {
  return {
    minor: out.minor === true,
    guardianName: typeof out.guardianName === 'string' ? out.guardianName : '',
    healthGranted: typeof out.healthGranted === 'boolean' ? out.healthGranted : null,
    gymName: typeof out.gymName === 'string' ? out.gymName : ''
  }
}

/** What the server says. `pending` when something must be decided (the contract, the health data
 *  choice, or both); `student` is false for a professor or anyone who is not a student. Null on failure. */
export async function loadContract(api, slug) {
  if (!slug) return { pending: false, student: false }
  try {
    const out = await api(path(slug))
    if (!out || typeof out !== 'object') return { pending: false, student: false }
    const base = cleanAnswer(out)
    const student = 'healthGranted' in out || 'minor' in out
    if (out.pending !== true) return { pending: false, student, ...base }
    const needsContract = out.needsContract !== false && Number.isInteger(out.version) && typeof out.text === 'string' && !!out.text
    const needsHealth = out.needsHealth === true
    if (!needsContract && !needsHealth) return { pending: false, student, ...base }
    return {
      pending: true, student: true, needsContract, needsHealth, ...base,
      ...(needsContract ? { version: out.version, text: out.text, updatedAt: Number(out.updatedAt) || 0 } : {})
    }
  } catch {
    return null
  }
}

const clip = app => String(app || '').slice(0, 60)

/** Records what was decided on the first screen. 'stale' when the gym changed the text meanwhile
 *  (read the new one). `app` ("v1.4.6 android") goes into the gym's proof, beside the IP and phone. */
export async function acceptContract(api, slug, { version, health, guardian, app } = {}) {
  const body = { ...(Number.isInteger(version) ? { version } : {}), ...(typeof health === 'boolean' ? { health } : {}), ...(guardian ? { guardian } : {}), ...(app ? { app: clip(app) } : {}) }
  try {
    await api(`/api/academia/meu-contrato/aceitar?gym=${encodeURIComponent(slug)}`, { method: 'POST', body: JSON.stringify(body) })
    return 'ok'
  } catch (e) {
    if (e?.status === 409) return 'stale'
    return e?.status === 400 ? 'invalid' : 'error'
  }
}

/** Gives or takes back the health data authorisation later, from Settings. */
export async function setHealthConsent(api, slug, { health, guardian, app } = {}) {
  try {
    await api(`/api/academia/meu-consentimento?gym=${encodeURIComponent(slug)}`, { method: 'POST', body: JSON.stringify({ health: health === true, ...(guardian ? { guardian } : {}), ...(app ? { app: clip(app) } : {}) }) })
    return 'ok'
  } catch (e) {
    return e?.status === 400 ? 'invalid' : 'error'
  }
}

/** The guardian's part of the form is complete. */
export const guardianReady = g => !!g && String(g.name || '').trim().length >= 2 && RELATIONS.some(([id]) => id === g.relation) && g.confirm === true

/** The contract in force with the student's own data, to read again any time (Settings → Ver
 *  contrato): { gymName, version, updatedAt, text, acceptedVersion, acceptedAt }, or 'none' (the gym
 *  has no contract), 'not-student' or 'error'. */
export async function viewContract(api, slug) {
  if (!slug) return 'error'
  try {
    const out = await api(`/api/academia/meu-contrato/ver?gym=${encodeURIComponent(slug)}`)
    if (!out || !Number.isInteger(out.version) || !out.version || typeof out.text !== 'string' || !out.text) return 'none'
    return {
      gymName: typeof out.gymName === 'string' ? out.gymName : '',
      version: out.version, updatedAt: Number(out.updatedAt) || 0, text: out.text,
      acceptedVersion: Number.isInteger(out.acceptedVersion) ? out.acceptedVersion : 0, acceptedAt: Number(out.acceptedAt) || 0
    }
  } catch (e) {
    return e?.status === 403 ? 'not-student' : 'error'
  }
}
