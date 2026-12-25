// Pure pieces of the per-gym APK build (build.mjs): the Android resources that give the app the
// gym's name, colour and logo, and the checks around them. No image library: Android takes PNG,
// JPEG and WebP as resources as they are, so the logo goes in unchanged and the icon and splash
// are drawn around it in XML. The one thing read from the pixels is the logo's own background
// (logoBackground): the icon and the splash take that colour, so a logo drawn on white sits on
// white instead of showing as a white square on the gym's colour.

import zlib from 'node:zlib'

const HEX = /^#[0-9a-f]{6}$/i
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/
const LOGO_TYPES = ['png', 'jpg', 'webp']
const ANDROID_NS = 'xmlns:android="http://schemas.android.com/apk/res/android"'
const XML_HEAD = '<?xml version="1.0" encoding="utf-8"?>\n'
// Every folder Capacitor's splash lives in (main has PNGs per orientation, night and density):
// anydpi beats any density within its orientation and night bucket, so these six cover them all.
const SPLASH_DIRS = ['drawable', 'drawable-night', 'drawable-port-anydpi', 'drawable-land-anydpi', 'drawable-port-night-anydpi', 'drawable-land-night-anydpi']
// How big the logo sits on the icon, in dp: { d, cap }. The logo (already trimmed of empty margins
// by the panel, lib/logo-prepare.ts) is made as large as fits in a circle of diameter d, its longest
// side at most cap. Android draws the adaptive icon on 108 dp and every launcher mask (circle,
// squircle, rounded square) keeps the middle 66 dp circle, so d = 64 is never cut. A circle rather
// than a square limit lets a wide logo grow wide instead of shrinking to a strip. The plain 48 dp
// icons of Android 7 use the same rule on their own size. Never stretched, never cropped.
export const ICON_FIT = { d: 64, cap: 58 }
export const LEGACY_FIT = { d: 42, cap: 38 }
export const LEGACY_ROUND_FIT = { d: 40, cap: 34 }
// The finished icon pictures (icon-png.mjs) when the logo is a PNG: drawable name, side in px, the dp
// the square stands for, and how the logo fits in it.
export const ICON_PICTURES = [
  { name: 'gym_icon_fg', side: 432, canvasDp: 108, fit: ICON_FIT },
  { name: 'gym_icon_legacy', side: 192, canvasDp: 48, fit: LEGACY_FIT },
  { name: 'gym_icon_legacy_round', side: 192, canvasDp: 48, fit: LEGACY_ROUND_FIT }
]
// Behind the logo on the icon, unless the build is told otherwise (--fundo).
const ICON_BG = '#ffffff'
const SPLASH_LOGO_DP = 220

/** Width and height in dp for a logo whose longest side is `max`. */
export function fitDp(max, size) {
  const w = Number(size?.width) || 1, h = Number(size?.height) || 1
  const k = max / Math.max(w, h)
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}
/** Width and height in dp for a logo fitted in a circle of diameter d, longest side at most cap. */
export function fitCircleDp({ d, cap }, size) {
  const w = Number(size?.width) || 1, h = Number(size?.height) || 1
  const k = Math.min(d / Math.hypot(w, h), cap / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}
const dpItem = ({ w, h }) => `<item android:width="${w}dp" android:height="${h}dp" android:gravity="center" android:drawable="@drawable/gym_logo" />`
const iconItem = (fit, size) => dpItem(fitCircleDp(fit, size))
const logoItem = (max, size) => { const { w, h } = fitDp(max, size); return `<item android:width="${w}dp" android:height="${h}dp" android:gravity="center" android:drawable="@drawable/gym_logo" />` }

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

/**
 * The first pixel of a PNG, { r, g, b, a } (0-255), or null when it cannot be read. Only the
 * top-left pixel: every PNG filter leaves the first pixel of the first row as it is (the pixels
 * it would look at are all zero there), so no row has to be unfiltered, interlaced ones included.
 */
export function pngCorner(buf) {
  try {
    if (!Buffer.isBuffer(buf) || buf.readUInt32BE(0) !== 0x89504e47) return null
    let i = 8, ihdr = null, plte = null, trns = null
    const idat = []
    while (i + 8 <= buf.length) {
      const len = buf.readUInt32BE(i), type = buf.toString('latin1', i + 4, i + 8), data = buf.subarray(i + 8, i + 8 + len)
      if (type === 'IHDR') ihdr = { depth: data[8], color: data[9] }
      else if (type === 'PLTE') plte = data
      else if (type === 'tRNS') trns = data
      else if (type === 'IDAT') idat.push(data)
      else if (type === 'IEND') break
      i += 12 + len
    }
    if (!ihdr || !idat.length) return null
    const { depth, color } = ihdr
    const raw = zlib.inflateSync(Buffer.concat(idat))
    const at = k => (depth === 16 ? raw[1 + 2 * k] : raw[1 + k])   // byte 0 is the row's filter type
    const scale = v => (depth >= 8 ? v : Math.round(v * 255 / ((1 << depth) - 1)))
    const sub = () => raw[1] >> (8 - depth)                        // a sub-byte sample, first in its byte
    if (color === 6) return { r: at(0), g: at(1), b: at(2), a: at(3) }
    if (color === 2) {
      const px = { r: at(0), g: at(1), b: at(2), a: 255 }
      if (trns && trns.length >= 6 && depth === 8 && trns.readUInt16BE(0) === px.r && trns.readUInt16BE(2) === px.g && trns.readUInt16BE(4) === px.b) px.a = 0
      return px
    }
    if (color === 4) return { r: at(0), g: at(0), b: at(0), a: at(1) }
    if (color === 0) {
      const v = depth >= 8 ? at(0) : sub()
      const a = trns && trns.length >= 2 && trns.readUInt16BE(0) === v ? 0 : 255
      return { r: scale(v), g: scale(v), b: scale(v), a }
    }
    if (color === 3 && plte) {
      const k = depth === 8 ? raw[1] : sub()
      return { r: plte[3 * k], g: plte[3 * k + 1], b: plte[3 * k + 2], a: trns && k < trns.length ? trns[k] : 255 }
    }
    return null
  } catch { return null }
}

const hex = ({ r, g, b }) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')

/**
 * What goes behind the logo on the icon and the splash, one colour for both: `chosen` when the
 * build was told (--fundo); a logo with a background of its own on that same colour, read from its
 * corner, so the logo blends into the icon edge to edge instead of sitting in a box; a see-through
 * logo on white. (The panel fills a light see-through logo with the gym colour before saving, so a
 * white logo never lands on white.) A JPEG or WebP is not read: it goes on white.
 */
export function logoBackground(buf, type, primary, chosen) {
  if (HEX.test(chosen || '')) return chosen.toLowerCase()
  if (type === 'png') {
    const px = pngCorner(buf)
    if (!px || px.a < 128) return '#ffffff'
    return hex(px)
  }
  return '#ffffff'
}

// With pictures, the logo is already placed with its margin on an icon-sized square (icon-png.mjs):
// nothing here sizes it, so no screen can stretch it.
const adaptivePictureIcon = `${XML_HEAD}<!-- The gym's icon (scripts/gym-apk): its logo, placed in a picture, on the logo's own background. -->
<adaptive-icon ${ANDROID_NS}>
    <background android:drawable="@color/gym_icon_bg" />
    <foreground android:drawable="@drawable/gym_icon_fg" />
</adaptive-icon>
`
const legacyPictureIcon = round => `${XML_HEAD}<layer-list ${ANDROID_NS}>
    <item>
        <shape android:shape="${round ? 'oval' : 'rectangle'}">
            <solid android:color="@color/gym_icon_bg" />${round ? '' : '\n            <corners android:radius="8dp" />'}
        </shape>
    </item>
    <item android:drawable="@drawable/${round ? 'gym_icon_legacy_round' : 'gym_icon_legacy'}" />
</layer-list>
`

const adaptiveIcon = size => `${XML_HEAD}<!-- The gym's icon (scripts/gym-apk): its logo on the logo's own background. -->
<adaptive-icon ${ANDROID_NS}>
    <background android:drawable="@color/gym_icon_bg" />
    <foreground>
        <layer-list>
            ${iconItem(ICON_FIT, size)}
        </layer-list>
    </foreground>
</adaptive-icon>
`

// Android 7 (API 24 and 25) has no adaptive icons: the same picture as a plain drawable.
const legacyIcon = (round, size) => `${XML_HEAD}<layer-list ${ANDROID_NS}>
    <item>
        <shape android:shape="${round ? 'oval' : 'rectangle'}">
            <solid android:color="@color/gym_icon_bg" />${round ? '' : '\n            <corners android:radius="8dp" />'}
        </shape>
    </item>
    ${iconItem(round ? LEGACY_ROUND_FIT : LEGACY_FIT, size)}
</layer-list>
`

// The opening screen: the logo, large and alone, on its own background, so it reads as the
// gym's screen and not as a picture pasted on a coloured page.
const splash = size => `${XML_HEAD}<layer-list ${ANDROID_NS}>
    <item android:drawable="@color/gym_splash_bg" />
    ${logoItem(SPLASH_LOGO_DP, size)}
</layer-list>
`

/**
 * The resource overlay for one gym, as { 'folder/file.xml': text }. The logo itself goes to
 * drawable-nodpi/gym_logo.<logo> (build.mjs writes it). Without a logo, the name and colour change
 * and the app keeps its own icons.
 */
export function gymResFiles({ appName, primary, logo, launcherNames, background, iconBackground, logoSize, iconPictures = false }) {
  if (!HEX.test(primary || '')) throw new Error(`cor da academia inválida: ${primary}`)
  // The opening screen sits on the logo's own background (or the gym colour); the icon on white.
  const splashBg = HEX.test(background || '') ? background.toLowerCase() : primary.toLowerCase()
  const iconBg = HEX.test(iconBackground || '') ? iconBackground.toLowerCase() : ICON_BG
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
    <color name="gym_icon_bg">${iconBg}</color>
    <color name="gym_splash_bg">${splashBg}</color>
</resources>
`,
  }
  if (!logo) return files
  for (const n of launcherNames) {
    files[`mipmap-anydpi-v26/${n}.xml`] = iconPictures ? adaptivePictureIcon : adaptiveIcon(logoSize)
    files[`mipmap-anydpi/${n}.xml`] = iconPictures ? legacyPictureIcon(n.endsWith('_round')) : legacyIcon(n.endsWith('_round'), logoSize)
  }
  for (const dir of SPLASH_DIRS) files[`${dir}/splash.xml`] = splash(logoSize)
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
