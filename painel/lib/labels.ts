// Rótulos em português para os códigos que a API devolve.

export const STUDENT_STATUS: Record<string, string> = {
  ENROLLED: 'Matriculado', ACTIVE: 'Ativo', SUSPENDED: 'Suspenso', CANCELLED: 'Cancelado'
}

// Para onde um aluno pode ir a partir da situação atual.
export function studentActions(status: string): Array<[string, string]> {
  if (status === 'CANCELLED') return []
  if (status === 'SUSPENDED') return [['ACTIVE', 'Reativar'], ['CANCELLED', 'Cancelar']]
  if (status === 'ENROLLED') return [['ACTIVE', 'Ativar'], ['CANCELLED', 'Cancelar']]
  return [['SUSPENDED', 'Suspender'], ['CANCELLED', 'Cancelar']]
}

export const PAYMENT_METHOD: Record<string, string> = {
  DINHEIRO: 'Dinheiro', PIX: 'Pix', CARTAO_MAQUININHA: 'Maquininha', TRANSFERENCIA: 'Transferência', OUTRO: 'Outro'
}

export const EQUIPMENT_STATUS: Record<string, string> = {
  OK: 'Funcionando', MANUTENCAO: 'Em manutenção', FORA: 'Fora de uso'
}

export const ENTRY_REASON: Record<string, string> = {
  ok: 'Liberado',
  'not-found': 'Aluno não encontrado',
  cancelled: 'Matrícula cancelada',
  suspended: 'Matrícula suspensa',
  'not-active': 'Matrícula ainda não ativa',
  unpaid: 'Mensalidade do mês em aberto',
  'invalid-qr': 'QR inválido ou de outra academia',
  'expired-qr': 'QR vencido: peça para abrir a tela de entrada de novo',
  'reused-qr': 'Este QR já foi usado'
}

export const ROLE: Record<string, string> = { admin: 'Administrador', manager: 'Gerente', reception: 'Recepção', professor: 'Professor' }

export const GYM_STATUS: Record<string, string> = { draft: 'Rascunho', active: 'Ativa', paused: 'Pausada' }

export const canManage = (role: string) => role === 'admin' || role === 'manager'
