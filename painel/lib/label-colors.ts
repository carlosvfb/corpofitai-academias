// Cores das etiquetas das máquinas: o fundo é a cor principal da academia; o número usa a cor de
// destaque quando ela é lida de longe sobre esse fundo (contraste WCAG de 4,5 ou mais), senão o
// preto ou o branco que contrastam mais; o nome do exercício vai sempre no de maior contraste.
import { inkFor } from './color.ts'

export const LABEL_MIN_CONTRAST = 4.5
const HEX = /^#?([0-9a-f]{6})$/i

function luminance(hex: string): number {
  const m = HEX.exec(hex)
  if (!m) return 0
  const n = parseInt(m[1], 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** O preto ou o branco com mais contraste sobre o fundo (o inkFor do painel, conferido). */
function bestInk(bg: string): string {
  const ink = inkFor(bg)
  const other = ink === '#ffffff' ? '#10140a' : '#ffffff'
  return contrastRatio(ink, bg) >= contrastRatio(other, bg) ? ink : other
}

export function labelColors(primary: string | undefined, accent: string | undefined) {
  const bg = HEX.test(primary || '') ? `#${HEX.exec(primary as string)![1].toLowerCase()}` : '#111111'
  const text = bestInk(bg)
  const acc = HEX.test(accent || '') ? `#${HEX.exec(accent as string)![1].toLowerCase()}` : ''
  const number = acc && contrastRatio(acc, bg) >= LABEL_MIN_CONTRAST ? acc : text
  return { bg, number, text }
}
