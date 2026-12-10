// Pure pieces of the per-gym APK build (build.mjs): the Android resources that give the app the
// gym's name, colour and logo, and the checks around them. No image library: Android takes PNG,
// JPEG and WebP as resources as they are, so the logo goes in unchanged and the icon and splash
// are drawn around it in XML.

const HEX = /^#[0-9a-f]{6}$/i
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/
const LOGO_TYPES = ['png', 'jpg', 'webp']
const ANDROID_NS = 'xmlns:android="http://schemas.android.com/apk/res/android"'
const XML_HEAD = '<?xml version="1.0" encoding="utf-8"?>\n'
// Every folder Capacitor's splash lives in (main has PNGs per orientation, night and density):
// anydpi beats any density within its orientation and night bucket, so these six cover them all.
const SPLASH_DIRS = ['drawable', 'drawable-night', 'drawable-port-anydpi', 'drawable-land-anydpi', 'drawable-port-night-anydpi', 'drawable-land-night-anydpi']
// How much room the logo leaves around it in the launcher icon (the round mask cuts the corners).
const ICON_INSET = '20%'
const LEGACY_INSET_DP = 9

/** Text for an Android <string>: XML-escaped, and quotes, backslashes and a leading @ or ? escaped for aapt. */
export function xmlString(s) {
  const out = String(s)
    .replace(/\\/g, '\\\\')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/'/g, "\\'").replace(/"/g, '\\"')
  return /^[@?]/.test(out) ? '\\' + out : out
}

function jpegSize(buf) {
  let i = 2
  while (i + 9 <= buf.length) {
    if (buf[i] !== 0xff) return null
    const marker = buf[i + 1]
    const isSof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)
    if (isSof) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) }
    i += 2 + buf.readUInt16BE(i + 2)
  }
  return null
}

function webpSize(buf) {
  const chunk = buf.toString('latin1', 12, 16)
  if (chunk === 'VP8 ' && buf.length >= 30) return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff }
  if (chunk === 'VP8L' && buf.length >= 25) {
    const b = buf.readUInt32LE(21)
    return { width: (b & 0x3fff) + 1, height: ((b >>> 14) & 0x3fff) + 1 }
  }
  if (chunk === 'VP8X' && buf.length >= 30) return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) }
  return null
}

/** The logo's type and size from its own bytes: { type: 'png' | 'jpg' | 'webp', width, height }, or null. */
export function imageInfo(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null
  if (buf.readUInt32BE(0) === 0x89504e47 && buf.length >= 24) return { type: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
  if (buf[0] === 0xff && buf[1] === 0xd8) { const s = jpegSize(buf); return s && { type: 'jpg', ...s } }
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') { const s = webpSize(buf); return s && { type: 'webp', ...s } }
  return null
}

const adaptiveIcon = () => `${XML_HEAD}<!-- The gym's icon (scripts/gym-apk): its colour behind its logo. -->
<adaptive-icon ${ANDROID_NS}>
    <background android:drawable="@color/gym_brand" />
    <foreground>
        <inset android:drawable="@drawable/gym_logo" android:inset="${ICON_INSET}" />
    </foreground>
</adaptive-icon>
`

// Android 7 (API 24 and 25) has no adaptive icons: the same picture as a plain drawable.
const legacyIcon = round => `${XML_HEAD}<layer-list ${ANDROID_NS}>
    <item>
        <shape android:shape="${round ? 'oval' : 'rectangle'}">
            <solid android:color="@color/gym_brand" />${round ? '' : '\n            <corners android:radius="8dp" />'}
        </shape>
    </item>
    <item android:left="${LEGACY_INSET_DP}dp" android:top="${LEGACY_INSET_DP}dp" android:right="${LEGACY_INSET_DP}dp" android:bottom="${LEGACY_INSET_DP}dp" android:drawable="@drawable/gym_logo" />
</layer-list>
`

const splash = () => `${XML_HEAD}<layer-list ${ANDROID_NS}>
    <item android:drawable="@color/gym_brand" />
    <item android:width="160dp" android:height="160dp" android:gravity="center" android:drawable="@drawable/gym_logo" />
</layer-list>
`

/**
 * The resource overlay for one gym, as { 'folder/file.xml': text }. The logo itself goes to
 * drawable-nodpi/gym_logo.<logo> (build.mjs writes it). Without a logo, the name and colour change
 * and the app keeps its own icons.
 */
export function gymResFiles({ appName, primary, logo, launcherNames }) {
  if (!HEX.test(primary || '')) throw new Error(`cor da academia inválida: ${primary}`)
  if (logo !== null && !LOGO_TYPES.includes(logo)) throw new Error(`tipo de logo não aceito: ${logo}`)
  const name = xmlString(appName)
  const files = {
    'values/strings.xml': `${XML_HEAD}<!-- The gym's app name (scripts/gym-apk), over main's. -->
<resources>
    <string name="app_name">${name}</string>
    <string name="title_activity_main">${name}</string>
</resources>
`,
    'values/gym_brand.xml': `${XML_HEAD}<resources>
    <color name="gym_brand">${primary.toLowerCase()}</color>
</resources>
`,
  }
  if (!logo) return files
  for (const n of launcherNames) {
    files[`mipmap-anydpi-v26/${n}.xml`] = adaptiveIcon()
    files[`mipmap-anydpi/${n}.xml`] = legacyIcon(n.endsWith('_round'))
  }
  for (const dir of SPLASH_DIRS) files[`${dir}/splash.xml`] = splash()
  return files
}

/** The address the app opens: the student web app, told which gym it belongs to. */
export function serverUrlFor(api, slug) {
  const u = new URL(api)
  if (u.protocol !== 'https:') throw new Error(`o endereço do app precisa ser https: ${api}`)
  if (!SLUG.test(slug || '')) throw new Error(`endereço de academia inválido: ${slug}`)
  u.search = ''
  u.hash = ''
  u.searchParams.set('academia', slug)
  return u.toString()
}

export const isAppId = s => typeof s === 'string' && /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(s)

/** Minutes since 1970: higher on every build, so a new APK always installs over the last one. */
export const versionCodeAt = date => Math.floor(date.getTime() / 60_000)

/** The file names inside a zip (an APK), from its central directory. */
export function zipEntryNames(buf) {
  let end = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break }
  }
  if (end < 0) throw new Error('o APK não é um zip válido')
  const count = buf.readUInt16LE(end + 10)
  if (count === 0xffff) throw new Error('APK grande demais para conferir (zip64)')
  const names = []
  let p = buf.readUInt32LE(end + 16)
  for (let k = 0; k < count; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('índice do APK corrompido')
    const nameLen = buf.readUInt16LE(p + 28)
    names.push(buf.toString('utf8', p + 46, p + 46 + nameLen))
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32)
  }
  return names
}

/** Exercise media licensed for openGym only: none of it may ship in a gym's app. */
export const mediaEntries = names => names.filter(n => /(^|\/)(exercise-media|catalogue\/media)\//i.test(n))
