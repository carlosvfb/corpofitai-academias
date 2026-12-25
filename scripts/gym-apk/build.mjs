#!/usr/bin/env node
// Builds one gym's own Android app from the standard one: the gym's name under the icon, its own
// application id (each gym installs as a separate app), its colour and logo on the icon and the
// splash, and the student web app opened already knowing the gym (?academia=<slug>, which
// frontend/src/lib/gym-brand.js reads). Everything comes from the gym's brand in the super-admin.
//
//   node scripts/gym-apk/build.mjs --academia demo-fit
//   node scripts/gym-apk/build.mjs --academia demo-fit --api https://apicfia.vercel.app --logo logo.png --versao 1.0.0
//   (--app <https://...> when the phone should open another address than --api)
//
// Needs a JDK 21 (GYM_JAVA_HOME, or JAVA_HOME) and the Android SDK (frontend/android/local.properties).
// Signing, for an APK that goes to students: GYM_KEYSTORE, GYM_KEYSTORE_PASSWORD, GYM_KEY_ALIAS and
// GYM_KEY_PASSWORD. Without them the APK is signed with Android's debug key: fine to try on your
// own phone, never to hand out (a later APK signed with the real key will not install over it).
//
// No exercise media goes in (licensed for openGym only): the web build runs with VITE_NO_MEDIA and
// the finished APK is checked file by file before it is kept.
import { parseArgs } from 'node:util'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { decodePng, placeLogo } from './icon-png.mjs'
import { ICON_PICTURES, fitCircleDp, gymResFiles, imageInfo, logoBackground, isAppId, mediaEntries, serverUrlFor, versionCodeAt, zipEntryNames } from './res.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const FRONT = path.join(ROOT, 'frontend')
const ANDROID = path.join(FRONT, 'android')
const APP = path.join(ANDROID, 'app')
const WIN = process.platform === 'win32'
const MAX_LOGO_BYTES = 1024 * 1024
const MIN_LOGO_PX = 192
// Files `cap sync` rewrites: tracked ones go back to what they were, the generated one too.
const RESTORE = [
  path.join(APP, 'capacitor.build.gradle'),
  path.join(ANDROID, 'capacitor.settings.gradle'),
  path.join(APP, 'src/main/assets/capacitor.config.json'),
]

const fail = msg => { throw new Error(msg) }
const log = msg => process.stdout.write(msg + '\n')

function options() {
  const { values } = parseArgs({
    options: {
      academia: { type: 'string' },
      api: { type: 'string', default: process.env.GYM_API_URL || 'https://apicfia.vercel.app' },
      // Where the phone opens the student app, when it is not the API's own address (or to try a local API).
      app: { type: 'string' },
      logo: { type: 'string' },
      // The colour behind the logo on the icon and the splash, e.g. --fundo #ffffff (when guessing it is wrong).
      fundo: { type: 'string' },
      versao: { type: 'string' },
      saida: { type: 'string', default: path.join(ROOT, 'dist-apk') },
    },
  })
  if (!values.academia) fail('Diga qual academia: --academia <endereço da academia, ex.: demo-fit>')
  return values
}

async function fetchBrand(api, slug) {
  const res = await fetch(new URL(`/api/academia/marca?slug=${encodeURIComponent(slug)}`, api))
  if (res.status === 404) fail(`A academia "${slug}" não existe ou está pausada em ${api}.`)
  if (!res.ok) fail(`A API respondeu ${res.status} ao pedir a marca da academia.`)
  const gym = (await res.json())?.gym
  if (!gym || !isAppId(gym.appId)) fail('A API devolveu uma marca sem identificador de app válido.')
  return gym
}

async function readLogo(gym, file) {
  let buf = null
  if (file) buf = fs.readFileSync(path.resolve(file))
  else if (gym.logoUrl) {
    if (!gym.logoUrl.startsWith('https://')) fail('O logo da academia não está num endereço https.')
    const res = await fetch(gym.logoUrl)
    if (!res.ok) fail(`Não foi possível baixar o logo (${res.status}): ${gym.logoUrl}`)
    buf = Buffer.from(await res.arrayBuffer())
  }
  if (!buf) return null
  if (buf.length > MAX_LOGO_BYTES) fail('O logo passa de 1 MB.')
  const info = imageInfo(buf)
  if (!info) fail('O logo precisa ser PNG, JPEG ou WebP.')
  if (info.width !== info.height) log(`  aviso: o logo não é quadrado (${info.width}×${info.height}), fica com as proporções dele no ícone, sem esticar.`)
  if (Math.min(info.width, info.height) < MIN_LOGO_PX) log(`  aviso: o logo é pequeno (${info.width}×${info.height}), pode ficar borrado. Use 512×512 ou maior.`)
  return { buf, ...info }
}

function run(cmd, args, { cwd, env, redact = [] } = {}) {
  const shown = [cmd, ...args].join(' ').replace(new RegExp(redact.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') || '$^', 'g'), '***')
  log(`  > ${shown}`)
  const r = spawnSync(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: 'inherit', shell: WIN })
  if (r.status !== 0) fail(`O comando falhou (${r.status ?? r.error?.message}): ${shown}`)
}

function javaHome() {
  const home = process.env.GYM_JAVA_HOME || process.env.JAVA_HOME
  if (!home || !fs.existsSync(path.join(home, 'bin', WIN ? 'java.exe' : 'java')) || !fs.existsSync(path.join(home, 'lib', 'jvm.cfg'))) {
    fail('Não achei um JDK válido. Aponte GYM_JAVA_HOME (ou JAVA_HOME) para um JDK 21, ex.: C:\\Program Files\\Java\\jdk-21')
  }
  return home
}

function signing() {
  const { GYM_KEYSTORE: store, GYM_KEYSTORE_PASSWORD: storePass, GYM_KEY_ALIAS: alias, GYM_KEY_PASSWORD: keyPass } = process.env
  if (store) {
    if (!storePass || !alias || !keyPass) fail('Com GYM_KEYSTORE, informe também GYM_KEYSTORE_PASSWORD, GYM_KEY_ALIAS e GYM_KEY_PASSWORD.')
    if (!fs.existsSync(store)) fail(`A chave GYM_KEYSTORE não existe: ${store}`)
    return { store, storePass, alias, keyPass, test: false }
  }
  // The automatic build (.github/workflows/gym-apk.yml) never falls back to the test key.
  if (process.env.GYM_REQUIRE_KEY) fail('Falta a chave de assinatura (GYM_KEYSTORE): este build não pode sair com a chave de teste.')
  const debug = path.join(os.homedir(), '.android', 'debug.keystore')
  if (!fs.existsSync(debug)) fail('Sem GYM_KEYSTORE e sem a chave de teste do Android (~/.android/debug.keystore). Gere um build debug uma vez ou informe a chave.')
  return { store: debug, storePass: 'android', alias: 'androiddebugkey', keyPass: 'android', test: true }
}

function writeRes(dir, gym, logo, fundo) {
  fs.rmSync(dir, { recursive: true, force: true })
  const launcherNames = fs.readdirSync(path.join(APP, 'src/main/res/mipmap-anydpi-v26'))
    .filter(f => f.endsWith('.xml')).map(f => f.slice(0, -4))
  const background = logo ? logoBackground(logo.buf, logo.type, gym.brand?.primary, fundo) : null
  if (background) log(`  fundo do ícone e da abertura: ${background}`)
  // A PNG logo becomes finished icon pictures (icon-png.mjs); another format keeps the XML sizing.
  const pixels = logo?.type === 'png' ? decodePng(logo.buf) : null
  if (logo && !pixels) log('  aviso: o logo não é um PNG que o build lê; o ícone usa o logo como está.')
  const files = gymResFiles({ appName: gym.appName || gym.name, primary: gym.brand?.primary, logo: logo?.type ?? null, launcherNames, background, iconBackground: background, logoSize: logo && { width: logo.width, height: logo.height }, iconPictures: !!pixels })
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.join(dir, path.dirname(rel)), { recursive: true })
    fs.writeFileSync(path.join(dir, rel), text)
  }
  if (logo) {
    fs.mkdirSync(path.join(dir, 'drawable-nodpi'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'drawable-nodpi', `gym_logo.${logo.type}`), logo.buf)
    if (pixels) for (const p of ICON_PICTURES) {
      const { w, h } = fitCircleDp(p.fit, pixels)
      fs.writeFileSync(path.join(dir, 'drawable-nodpi', `${p.name}.png`), placeLogo(pixels, { side: p.side, canvasDp: p.canvasDp, w, h }))
    }
  }
}

function pointAppAt(gym, url) {
  const file = path.join(APP, 'src/main/assets/capacitor.config.json')
  const config = JSON.parse(fs.readFileSync(file, 'utf8'))
  const patched = { ...config, appId: gym.appId, appName: gym.appName || gym.name, server: { ...(config.server || {}), url } }
  fs.writeFileSync(file, JSON.stringify(patched, null, 2) + '\n')
}

function keepApk(slug, versionName, versionCode, outDir) {
  const built = path.join(APP, 'build/outputs/apk/sideload/release')
  const apk = fs.readdirSync(built).find(f => f.endsWith('.apk'))
  if (!apk) fail(`O Gradle não deixou nenhum APK em ${built}.`)
  if (apk.includes('unsigned')) fail('O APK saiu sem assinatura.')
  const buf = fs.readFileSync(path.join(built, apk))
  const media = mediaEntries(zipEntryNames(buf))
  if (media.length) fail(`O APK tem mídia licenciada dos exercícios (${media.length} arquivos, ex.: ${media[0]}). Nada foi salvo.`)
  fs.mkdirSync(outDir, { recursive: true })
  const out = path.join(outDir, `${slug}-${versionName}-${versionCode}.apk`)
  fs.writeFileSync(out, buf)
  return { out, size: buf.length }
}

async function main() {
  const opt = options()
  const appUrl = serverUrlFor(opt.app || opt.api, opt.academia)
  const java = javaHome()
  const sign = signing()

  log(`1/5 Marca da academia "${opt.academia}" em ${opt.api}`)
  const gym = await fetchBrand(opt.api, opt.academia)
  const logo = await readLogo(gym, opt.logo)
  log(`  ${gym.appName || gym.name} · ${gym.appId} · cor ${gym.brand?.primary} · ${logo ? `logo ${logo.type} ${logo.width}×${logo.height}` : 'sem logo (fica o ícone padrão)'}`)

  const versionCode = versionCodeAt(new Date())
  const versionName = opt.versao || new Date().toISOString().slice(0, 10).replaceAll('-', '.')
  const resDir = path.join(APP, 'build/gym-res', opt.academia)
  const saved = new Map(RESTORE.filter(f => fs.existsSync(f)).map(f => [f, fs.readFileSync(f)]))
  try {
    log('2/5 Recursos da academia (nome, cor, ícone, abertura)')
    writeRes(resDir, gym, logo, opt.fundo)

    log('3/5 App web sem mídia de exercícios')
    run('npx', ['vite', 'build'], { cwd: FRONT, env: { VITE_NO_MEDIA: '1' } })
    if (fs.existsSync(path.join(FRONT, 'dist/exercise-media'))) fail('O build web trouxe a mídia dos exercícios; nada foi gerado.')
    run('npx', ['cap', 'sync', 'android'], { cwd: FRONT })
    pointAppAt(gym, appUrl)

    log('4/5 APK (Gradle)')
    const gradlew = path.join(ANDROID, WIN ? 'gradlew.bat' : 'gradlew')
    run(gradlew, [
      'assembleSideloadRelease', '--console=plain',
      `-PgymAppId=${gym.appId}`, `-PgymVersionCode=${versionCode}`, `-PgymVersionName=${versionName}`, `-PgymRes=${resDir}`,
      `-Pandroid.injected.signing.store.file=${sign.store}`, `-Pandroid.injected.signing.store.password=${sign.storePass}`,
      `-Pandroid.injected.signing.key.alias=${sign.alias}`, `-Pandroid.injected.signing.key.password=${sign.keyPass}`,
    ], { cwd: ANDROID, env: { JAVA_HOME: java }, redact: [sign.storePass, sign.keyPass] })

    log('5/5 Conferência (sem mídia licenciada) e cópia')
    const { out, size } = keepApk(opt.academia, versionName, versionCode, opt.saida)
    log(`\nPronto: ${out} (${(size / 1048576).toFixed(1)} MB)`)
    log(`  ${gym.appName || gym.name} · ${gym.appId} · versão ${versionName} (${versionCode}) · abre ${appUrl}`)
    if (sign.test) log('  ATENÇÃO: assinado com a chave de TESTE do Android. Serve para testar no seu celular; não entregue aos alunos.')
  } finally {
    for (const [f, buf] of saved) fs.writeFileSync(f, buf)
  }
}

main().catch(e => { process.stderr.write(`\nErro: ${e.message}\n`); process.exit(1) })
