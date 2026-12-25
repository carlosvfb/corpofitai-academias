#!/usr/bin/env node
// The last step of .github/workflows/gym-apk.yml: sends the finished APK straight to the panel's
// private Vercel Blob (the panel only signs the upload, app/api/apk/ci/upload) and tells the panel
// it is done, which records it in the API and deletes the APK it replaces. With --falhou, only
// reports the failure (and the run's log link). Authorised by GYM_BUILD_TOKEN, never a session.
//
//   node scripts/gym-apk/ci-upload.mjs --gym g_x --academia demo-fit --versao 2026.12.25.1430 --dir out --painel https://...
//   node scripts/gym-apk/ci-upload.mjs --gym g_x --painel https://... --falhou "mensagem" --log https://github.com/...
import { parseArgs } from 'node:util'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const { values: opt } = parseArgs({
  options: {
    gym: { type: 'string' }, academia: { type: 'string' }, versao: { type: 'string' },
    dir: { type: 'string' }, painel: { type: 'string' }, falhou: { type: 'string' }, log: { type: 'string' },
  },
})
const token = process.env.GYM_BUILD_TOKEN || ''
const fail = msg => { process.stderr.write(`Erro: ${msg}\n`); process.exit(1) }
if (!/^g_[A-Za-z0-9_-]{1,40}$/.test(opt.gym || '')) fail('--gym inválido')
if (!/^https:\/\/[^/]+$/.test(opt.painel || '')) fail('--painel precisa ser https://<domínio>')
if (token.length < 32) fail('GYM_BUILD_TOKEN ausente')
const auth = { Authorization: `Bearer ${token}` }

async function done(body) {
  const res = await fetch(`${opt.painel}/api/apk/ci/done`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const text = await res.text()
  if (!res.ok) fail(`o painel respondeu ${res.status}: ${text.slice(0, 300)}`)
}

if (opt.falhou !== undefined) {
  await done({ gymId: opt.gym, failed: { error: opt.falhou, logUrl: opt.log || '' } })
  process.stdout.write('Falha avisada ao painel.\n')
  process.exit(0)
}

if (!/^[0-9A-Za-z.+_-]{1,32}$/.test(opt.versao || '')) fail('--versao inválida')
const apks = fs.readdirSync(opt.dir || '.').filter(f => f.endsWith('.apk'))
if (apks.length !== 1) fail(`esperava um APK em ${opt.dir}, achei ${apks.length}`)
const file = path.join(opt.dir, apks[0])
const bytes = fs.readFileSync(file)

// @vercel/blob comes from the panel's own install (npm ci --prefix painel), not a new dependency.
const req = createRequire(path.join(ROOT, 'painel', 'package.json'))
const { uploadPresigned } = await import(pathToFileURL(req.resolve('@vercel/blob/client')).href)
const pathname = `apks/${opt.gym}/${opt.academia || 'app'}-${opt.versao}.apk`
process.stdout.write(`Enviando ${apks[0]} (${(bytes.length / 1048576).toFixed(1)} MB) para ${pathname}\n`)
const blob = await uploadPresigned(pathname, new Blob([bytes]), {
  access: 'private',
  handleUploadUrl: `${opt.painel}/api/apk/ci/upload`,
  headers: auth,
  clientPayload: JSON.stringify({ gymId: opt.gym }),
  contentType: 'application/vnd.android.package-archive',
  multipart: bytes.length > 8 * 1024 * 1024,
})
// The app checks the file it downloads against this before the installer opens.
const sha256 = createHash('sha256').update(bytes).digest('hex')
await done({ gymId: opt.gym, pathname: blob.pathname, version: opt.versao, sha256 })
process.stdout.write(`Pronto: o painel já entrega a versão ${opt.versao}.\n`)
