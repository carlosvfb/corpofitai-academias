// The gym this copy of the app belongs to, and its look (name, logo, colours).
//
// A gym's own APK opens the web app at `/?academia=<slug>` (scripts/build-gym-apk.mjs), so the
// address says which gym it is. The slug is kept here, so a later start without it in the
// address still knows the gym, and the brand is fetched again from the public
// GET /api/academia/marca on every start: what the super-admin changes in the panel reaches the
// student on the next open, without a new APK. Offline, the last brand seen stays.
//
// Nothing stored is trusted: the slug must look like a gym address and a colour must be a plain
// six-digit hex before it reaches CSS.

export const BRAND_KEY = 'corpofit_gym_brand_v1'
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/
const HEX = /^#[0-9a-f]{6}$/i

const validSlug = v => typeof v === 'string' && SLUG.test(v)

/** The gym slug from the address's query string, or null. */
export function gymSlugFrom(search) {
  try {
    const v = new URLSearchParams(search || '').get('academia')
    return validSlug(v) ? v : null
  } catch { return null }
}

function cleanBrand(v) {
  if (!v || typeof v !== 'object' || !validSlug(v.slug)) return null
  const text = (s, max) => (typeof s === 'string' ? s.trim().slice(0, max) : '')
  const logo = text(v.logoUrl, 500)
  return {
    slug: v.slug,
    name: text(v.name, 80),
    appName: text(v.appName, 30) || text(v.name, 30),
    appId: text(v.appId, 120),
    logoUrl: /^https:\/\//.test(logo) ? logo : '',
    brand: {
      primary: HEX.test(v.brand?.primary) ? v.brand.primary : '',
      accent: HEX.test(v.brand?.accent) ? v.brand.accent : '',
    },
    // The app version the super-admin published, and whether the gym includes the AI Coach.
    version: text(v.version, 32),
    // Where the app downloads that version, and its SHA-256 (lib/gym-update.js): both or neither.
    apkUrl: /^https:\/\//.test(text(v.apkUrl, 500)) && /^[0-9a-f]{64}$/.test(v.apkSha256 || '') ? text(v.apkUrl, 500) : '',
    apkSha256: /^https:\/\//.test(text(v.apkUrl, 500)) && /^[0-9a-f]{64}$/.test(v.apkSha256 || '') ? v.apkSha256 : '',
    ai: v.ai === true,
    // What the gym has (api/gyms/kit.js): the exercise filter for everyone in it. Null = no filter.
    kit: cleanKit(v.kit),
  }
}

const ID = /^[a-z0-9][a-z0-9 -]{0,39}$/
function cleanKit(k) {
  if (!k || typeof k !== 'object') return null
  const ids = list => [...new Set((Array.isArray(list) ? list : []).filter(v => typeof v === 'string' && ID.test(v)))].slice(0, 120)
  const equipment = ids(k.equipment), machines = ids(k.machines)
  return equipment.length || machines.length ? { equipment, machines } : null
}

export function readStoredBrand(storage) {
  try { return cleanBrand(JSON.parse(storage.getItem(BRAND_KEY) || 'null')) } catch { return null }
}

/**
 * The gym's brand: from the address or the stored gym, fetched fresh when the server answers.
 * Null when this copy belongs to no gym, or the server says the gym is gone (removed or paused).
 */
export async function loadGymBrand({ search, storage, fetch }) {
  const stored = readStoredBrand(storage)
  const slug = gymSlugFrom(search) || stored?.slug
  if (!slug) return null
  const fallback = stored?.slug === slug ? stored : null
  try {
    const res = await fetch(`/api/academia/marca?slug=${encodeURIComponent(slug)}`, { cache: 'no-store', credentials: 'same-origin' })
    if (res.status === 404) {
      storage.removeItem(BRAND_KEY)
      return null
    }
    if (!res.ok) return fallback
    const brand = cleanBrand((await res.json())?.gym)
    if (!brand) return fallback
    storage.setItem(BRAND_KEY, JSON.stringify(brand))
    return brand
  } catch {
    return fallback
  }
}

/**
 * The gym's colour for the app's accent, or null to keep the student's own choice. Only a profile
 * still on the app's default ('brand', or none saved) takes the gym colour: a colour the student
 * picked always wins.
 */
export function gymAccentFor(S, brand) {
  const primary = brand?.brand?.primary
  if (!primary || !HEX.test(primary)) return null
  const picked = S?.accent
  // 'lime' is the profile default (accent.js DEFAULT_ACCENT): a student who never picked a colour gets the gym's.
  return picked === undefined || picked === 'brand' || picked === 'lime' ? primary : null
}
