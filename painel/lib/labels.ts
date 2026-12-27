// Rótulos em português para os códigos que a API devolve.

export const STUDENT_STATUS: Record<string, string> = {
  ENROLLED: 'Matriculado', ACTIVE: 'Ativo', SUSPENDED: 'Suspenso', CANCELLED: 'Cancelado'
}

// Para onde um aluno pode ir a partir da situação atual.
// Ninguém ativa à mão: o aluno fica ativo quando o pagamento do mês entra (cartão ou Mensalidades).
// "Ativar"/"Reativar" só aparecem quando o mês já está pago.
export function studentActions(status: string, paidThisMonth = false): Array<[string, string]> {
  // Cancelado pode voltar: rematriculado, fica ativo quando pagar o mês.
  if (status === 'CANCELLED') return [['ENROLLED', 'Rematricular']]
  if (status === 'SUSPENDED') return paidThisMonth ? [['ACTIVE', 'Reativar'], ['CANCELLED', 'Cancelar']] : [['CANCELLED', 'Cancelar']]
  if (status === 'ENROLLED') return paidThisMonth ? [['ACTIVE', 'Ativar'], ['CANCELLED', 'Cancelar']] : [['CANCELLED', 'Cancelar']]
  return [['SUSPENDED', 'Suspender'], ['CANCELLED', 'Cancelar']]
}

export const PAYMENT_METHOD: Record<string, string> = {
  DINHEIRO: 'Dinheiro', PIX: 'Pix', CARTAO_MAQUININHA: 'Maquininha', TRANSFERENCIA: 'Transferência', OUTRO: 'Outro'
}
// Para mostrar um pagamento já registrado (o débito automático não se registra à mão).
export const PAYMENT_METHOD_LABEL: Record<string, string> = { ...PAYMENT_METHOD, MERCADOPAGO: 'Cartão · Mercado Pago' }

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

export const ROLE: Record<string, string> = { admin: 'Administrador', manager: 'Gerente', reception: 'Recepção', professor: 'Professor', maintenance: 'Manutenção' }

export const GYM_STATUS: Record<string, string> = { draft: 'Rascunho', active: 'Ativa', paused: 'Pausada' }

export const canManage = (role: string) => role === 'admin' || role === 'manager'
