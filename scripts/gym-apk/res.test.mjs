import test from 'node:test'
import assert from 'node:assert/strict'
import zlib from 'node:zlib'
import { xmlString, imageInfo, gymResFiles, pngCorner, logoBackground, serverUrlFor, isAppId, versionCodeAt, zipEntryNames, mediaEntries } from './res.mjs'

const png = (w, h) => {
  const b = Buffer.alloc(24)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0)
  b.writeUInt32BE(13, 8); b.write('IHDR', 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20)
  return b
}

test('an app name is safe inside an Android string resource', () => {
  assert.equal(xmlString('Demo Fit'), 'Demo Fit')
  assert.equal(xmlString("Gym D'Ávila & Cia <1>"), "Gym D\\'Ávila &amp; Cia &lt;1&gt;")
  assert.equal(xmlString('@string/x'), '\\@string/x')
  assert.equal(xmlString('?attr'), '\\?attr')
  assert.equal(xmlString('Say "hi"\\'), 'Say \\"hi\\"\\\\')
})

test('the logo type and size are read from the file itself', () => {
  assert.deepEqual(imageInfo(png(512, 512)), { type: 'png', width: 512, height: 512 })
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x00, 0x02, 0x00])
  assert.deepEqual(imageInfo(jpg), { type: 'jpg', width: 512, height: 256 })
  const webp = Buffer.alloc(30)
  webp.write('RIFF', 0); webp.write('WEBP', 8); webp.write('VP8 ', 12)
  webp.writeUInt16LE(300, 26); webp.writeUInt16LE(200, 28)
  assert.deepEqual(imageInfo(webp), { type: 'webp', width: 300, height: 200 })
  assert.equal(imageInfo(Buffer.from('<svg/>')), null)
})

test('the gym resources name the app, paint the icon and the splash, and cover every launcher icon', () => {
  const files = gymResFiles({ appName: "Gym D'Ávila", primary: '#0ea5e9', logo: 'png', launcherNames: ['ic_launcher', 'ic_launcher_round', 'ic_launcher_neon'] })
  assert.match(files['values/strings.xml'], /<string name="app_name">Gym D\\'Ávila<\/string>/)
  assert.match(files['values/strings.xml'], /<string name="title_activity_main">Gym D\\'Ávila<\/string>/)
  assert.match(files['values/gym_brand.xml'], /<color name="gym_brand">#0ea5e9<\/color>/)
  for (const n of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_neon']) {
    assert.match(files[`mipmap-anydpi-v26/${n}.xml`], /<adaptive-icon[\s\S]*@color\/gym_icon_bg[\s\S]*@drawable\/gym_logo/)
    assert.match(files[`mipmap-anydpi/${n}.xml`], /<layer-list/)
  }
  assert.match(files['mipmap-anydpi/ic_launcher_round.xml'], /android:shape="oval"/)
  for (const dir of ['drawable', 'drawable-night', 'drawable-port-anydpi', 'drawable-land-anydpi', 'drawable-port-night-anydpi', 'drawable-land-night-anydpi']) {
    assert.match(files[`${dir}/splash.xml`], /@drawable\/gym_logo/, dir)
  }
})

test('a logo that is not square keeps its proportions on the icon and the splash', () => {
  const f = gymResFiles({ appName: 'X', primary: '#0ea5e9', logo: 'jpg', launcherNames: ['ic_launcher'], logoSize: { width: 583, height: 537 } })
  assert.match(f['drawable/splash.xml'], /android:width="220dp" android:height="203dp"/)
  assert.match(f['mipmap-anydpi-v26/ic_launcher.xml'], /android:width="47dp" android:height="43dp"/)
  assert.match(f['mipmap-anydpi/ic_launcher.xml'], /android:width="31dp" android:height="28dp"/)
})

test('a wide logo grows wide on the icon instead of shrinking to a strip, and stays inside the safe circle', () => {
  const f = gymResFiles({ appName: 'X', primary: '#0ea5e9', logo: 'png', launcherNames: ['ic_launcher'], logoSize: { width: 900, height: 300 } })
  const [, w, h] = /android:width="(\d+)dp" android:height="(\d+)dp"/.exec(f['mipmap-anydpi-v26/ic_launcher.xml'])
  assert.equal(+w, 58)
  assert.ok(Math.hypot(+w, +h) <= 66)
})

test('the icon is white unless told otherwise; the splash sits on the logo background, else the gym colour', () => {
  const own = gymResFiles({ appName: 'X', primary: '#0EA5E9', logo: 'png', launcherNames: ['ic_launcher'], background: '#111827', iconBackground: '#FDE68A' })
  assert.match(own['values/gym_brand.xml'], /<color name="gym_icon_bg">#fde68a<\/color>/)
  assert.match(own['values/gym_brand.xml'], /<color name="gym_splash_bg">#111827<\/color>/)
  assert.match(own['drawable/splash.xml'], /@color\/gym_splash_bg/)
  const plain = gymResFiles({ appName: 'X', primary: '#0ea5e9', logo: 'png', launcherNames: ['ic_launcher'] })
  assert.match(plain['values/gym_brand.xml'], /<color name="gym_icon_bg">#ffffff<\/color>/)
  assert.match(plain['values/gym_brand.xml'], /<color name="gym_splash_bg">#0ea5e9<\/color>/)
})

// A real PNG, every pixel the same: colour type 6 (RGBA) or 2 (RGB), one filter byte per row.
const solidPng = (w, h, rgba, type = 6) => {
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); return b }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = type
  const px = type === 6 ? rgba : rgba.slice(0, 3)
  const row = Buffer.concat([Buffer.from([0]), ...Array(w).fill(Buffer.from(px))])
  const raw = Buffer.concat(Array(h).fill(row))
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

test('the logo background is read from the corner of a PNG', () => {
  assert.deepEqual(pngCorner(solidPng(4, 4, [255, 255, 255, 255])), { r: 255, g: 255, b: 255, a: 255 })
  assert.deepEqual(pngCorner(solidPng(3, 2, [18, 52, 86, 0], 2)), { r: 18, g: 52, b: 86, a: 255 })
  assert.equal(pngCorner(Buffer.from('not a png')), null)
})

test('a logo on its own background keeps it; a see-through one gets the gym colour; --fundo wins', () => {
  assert.equal(logoBackground(solidPng(4, 4, [255, 255, 255, 255]), 'png', '#0ea5e9'), '#ffffff')
  assert.equal(logoBackground(solidPng(4, 4, [10, 20, 30, 255]), 'png', '#0ea5e9'), '#0a141e')
  assert.equal(logoBackground(solidPng(4, 4, [0, 0, 0, 0]), 'png', '#0EA5E9'), '#ffffff')
  assert.equal(logoBackground(Buffer.from([0xff, 0xd8]), 'jpg', '#0ea5e9'), '#ffffff')
  assert.equal(logoBackground(solidPng(4, 4, [255, 255, 255, 255]), 'png', '#0ea5e9', '#111827'), '#111827')
})

test('without a logo only the name and the colour change, the icons stay', () => {
  const files = gymResFiles({ appName: 'Demo Fit', primary: '#0ea5e9', logo: null, launcherNames: ['ic_launcher'] })
  assert.deepEqual(Object.keys(files).sort(), ['values/gym_brand.xml', 'values/strings.xml'])
})

test('a colour that is not a plain hex is refused before it reaches a resource', () => {
  assert.throws(() => gymResFiles({ appName: 'X', primary: 'red;', logo: 'png', launcherNames: [] }), /cor/)
})

test('the app opens the gym in the student web app', () => {
  assert.equal(serverUrlFor('https://apicfia.vercel.app/', 'demo-fit'), 'https://apicfia.vercel.app/?academia=demo-fit')
  assert.throws(() => serverUrlFor('http://apicfia.vercel.app', 'demo-fit'), /https/)
  assert.throws(() => serverUrlFor('https://apicfia.vercel.app', '../x'), /academia/)
})

test('an Android application id has dotted lowercase segments that start with a letter', () => {
  assert.equal(isAppId('br.com.corpofitai.app.demo_fit'), true)
  assert.equal(isAppId('br.com.corpofitai.app.a24h'), true)
  for (const bad of ['', 'demo', 'br.com.1x', 'br.com.Demo', 'br..com', 'br.com.demo-fit']) assert.equal(isAppId(bad), false, bad)
})

test('every new build gets a higher version code, so it installs over the last one', () => {
  const a = versionCodeAt(new Date('2026-12-10T12:00:00Z'))
  const b = versionCodeAt(new Date('2026-12-10T12:01:00Z'))
  assert.ok(b > a)
  assert.ok(versionCodeAt(new Date('2100-01-01T00:00:00Z')) < 2_100_000_000)
})

test('the APK listing finds the files inside, and licensed media is caught', () => {
  const entry = name => {
    const n = Buffer.from(name)
    const h = Buffer.alloc(46); h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(n.length, 28)
    return Buffer.concat([h, n])
  }
  const cd = Buffer.concat([entry('AndroidManifest.xml'), entry('assets/public/index.html'), entry('assets/public/exercise-media/img/x.webp')])
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(3, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(4, 16)
  const zip = Buffer.concat([Buffer.from('PK\x03\x04'), cd, end])
  const names = zipEntryNames(zip)
  assert.deepEqual(names, ['AndroidManifest.xml', 'assets/public/index.html', 'assets/public/exercise-media/img/x.webp'])
  assert.deepEqual(mediaEntries(names), ['assets/public/exercise-media/img/x.webp'])
})

test('with icon pictures, the icon XML points at the finished pictures and sizes nothing', () => {
  const f = gymResFiles({ appName: 'X', primary: '#0ea5e9', logo: 'png', launcherNames: ['ic_launcher', 'ic_launcher_round'], logoSize: { width: 10, height: 10 }, iconPictures: true })
  assert.match(f['mipmap-anydpi-v26/ic_launcher.xml'], /<foreground android:drawable="@drawable\/gym_icon_fg" \/>/)
  assert.doesNotMatch(f['mipmap-anydpi-v26/ic_launcher.xml'], /android:width/)
  assert.match(f['mipmap-anydpi/ic_launcher.xml'], /@drawable\/gym_icon_legacy"/)
  assert.match(f['mipmap-anydpi/ic_launcher_round.xml'], /@drawable\/gym_icon_legacy_round"/)
})
