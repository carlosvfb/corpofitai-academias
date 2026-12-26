// A linha do tempo do contrato de um aluno no comprovante (api/gyms/contract-events.js), em frases.
import type { ContractEvent } from './types.ts'

const who = (e: ContractEvent) => {
  const a = e.actor
  if (!a) return ''
  if (a.kind === 'staff') return `por ${a.name || 'alguém da equipe'} (equipe)`
  if (a.kind === 'guardian') return `pelo responsável ${a.name || ''}`.trim()
  return a.name ? `pelo aluno (${a.name})` : 'pelo aluno'
}

export function describeEvent(e: ContractEvent): string {
  const v = e.version ? ` versão ${e.version}` : ''
  switch (e.type) {
    case 'published': return `Contrato${v} publicado pela academia ${who(e)}`.trim()
    case 'shown': return `Contrato${v} mostrado no app ao aluno pela primeira vez`
    case 'accepted': return `"Li e concordo" no contrato${v}, ${who(e)}`
    case 'health': return `Dados de saúde: ${e.detail || ''}, ${who(e)}`
    case 'signed-upload': return `Contrato assinado em papel enviado ${who(e)}${e.detail ? `: ${e.detail}` : ''}`
    case 'student-data': return `Cadastro do aluno ${e.detail?.startsWith('cadastro') ? 'criado' : 'alterado'} ${who(e)}${e.detail ? ` (${e.detail.replace(/^(cadastro|mudou): /, '')})` : ''}`
    case 'proof-viewed': return `Comprovante aberto ${who(e)}`
    default: return e.type
  }
}

/** De onde veio: IP, aparelho e versão do app, quando houver. */
export const originOf = (e: ContractEvent) => [e.ip && `IP ${e.ip}`, e.app && `app ${e.app}`, e.userAgent && e.userAgent].filter(Boolean).join(' · ')
