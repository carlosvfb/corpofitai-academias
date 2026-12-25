// Regras puras do preparo do logo no navegador (components/BrandCell.tsx): qualquer imagem que o
// super-admin escolher vira um PNG (ou WebP) de no máximo LOGO_MAX_PX, dentro do limite de 1 MB.
import { LOGO_TYPES, MAX_LOGO_BYTES } from './logo.ts'

// Grande o bastante para o maior ícone do Android (432 px no xxxhdpi) e a tela de abertura.
export const LOGO_MAX_PX = 1024

/** Tamanho final mantendo as proporções: o lado maior vira no máximo `max`, nunca aumenta. */
export function fitSize(width: number, height: number, max = LOGO_MAX_PX): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 }
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Se o arquivo já pode ir como está (tipo aceito, até 1 MB, sem passar de LOGO_MAX_PX). */
export function usableAsIs(type: string, size: number, width: number, height: number): boolean {
  return LOGO_TYPES.includes(type) && size <= MAX_LOGO_BYTES && Math.max(width, height) <= LOGO_MAX_PX
}
