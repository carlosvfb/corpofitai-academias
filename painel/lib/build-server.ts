// O lado servidor do "Gerar APK": pedir o build ao GitHub Actions e conversar com a API em nome do
// workflow. Dois segredos, só nas variáveis do projeto do painel na Vercel:
//   GITHUB_DISPATCH_TOKEN  token do GitHub com permissão de Actions (escrita) neste repositório
//   GYM_BUILD_TOKEN        o mesmo valor nos segredos do GitHub e na API: o workflow só fala com o
//                          painel usando ele, e o painel repassa à API
// GITHUB_REPO (dono/repositório) e GITHUB_REF (ramo) são opcionais.
import 'server-only'
import { timingSafeEqual } from 'node:crypto'
import { apiUrl } from './session.ts'

const MIN_TOKEN = 32
export const WORKFLOW = 'gym-apk.yml'

const buildToken = () => process.env.GYM_BUILD_TOKEN || ''
export const repo = () => process.env.GITHUB_REPO || 'carlosvfb/corpofitai-academias'

/** O build pode ser pedido daqui? (os dois segredos configurados) */
export const buildConfigured = () => Boolean(process.env.GITHUB_DISPATCH_TOKEN) && buildToken().length >= MIN_TOKEN

/** O pedido vem do workflow? Bearer com o token do build, comparado em tempo constante. */
export function fromWorkflow(header: string | null): boolean {
  const token = buildToken()
  if (token.length < MIN_TOKEN) return false
  const m = /^Bearer (.+)$/.exec(header || '')
  if (!m) return false
  const a = Buffer.from(m[1])
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** A API, com o token do build no lugar da sessão (só as rotas /api/academias/apk-ci aceitam). */
export function apiAsBuild(path: string, init: { method?: string; body?: string } = {}) {
  return fetch(apiUrl() + path, {
    method: init.method || 'GET',
    body: init.body,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${buildToken()}` }
  })
}

/** Pede ao GitHub o build do APK da academia. O GitHub responde 204 sem corpo quando aceita. */
export async function dispatchBuild(input: { slug: string; gymId: string; version: string }) {
  const res = await fetch(`https://api.github.com/repos/${repo()}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${process.env.GITHUB_DISPATCH_TOKEN}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ ref: process.env.GITHUB_REF || 'main', inputs: { academia: input.slug, gym_id: input.gymId, versao: input.version } })
  })
  if (res.ok) return { ok: true as const }
  const detail = await res.text().catch(() => '')
  console.error('apk build dispatch:', res.status, detail.slice(0, 300))
  const reason = res.status === 401 || res.status === 403 ? 'o token do GitHub não tem permissão de Actions neste repositório'
    : res.status === 404 ? 'o GitHub não achou o repositório ou o workflow gym-apk.yml'
    : `o GitHub respondeu ${res.status}`
  return { ok: false as const, error: `Não foi possível pedir o build: ${reason}.` }
}
