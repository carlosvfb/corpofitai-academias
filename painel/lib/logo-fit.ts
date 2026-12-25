// Regras puras do preparo do logo no navegador (lib/logo-prepare.ts): qualquer imagem que o
// super-admin escolher vira um PNG de no máximo LOGO_MAX_PX, sem margens vazias, pronto para ser o
// ícone e a tela de abertura do APK (scripts/gym-apk/res.mjs).

// Grande o bastante para o maior ícone do Android (432 px no xxxhdpi) e a tela de abertura.
export const LOGO_MAX_PX = 1024
// Alfa abaixo disso conta como transparente; cor a essa distância do fundo conta como fundo.
const ALPHA_EMPTY = 16
const SAME_COLOUR = 40
// Um logo transparente mais claro que isso some no fundo branco do ícone: vai sobre a cor da academia.
const LIGHT_LUMA = 215

/** Tamanho final mantendo as proporções: o lado maior vira no máximo `max`, nunca aumenta. */
export function fitSize(width: number, height: number, max = LOGO_MAX_PX): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 }
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export type Rgb = [number, number, number]
export type LogoShape = {
  /** 'transparent': fundo vazado; 'solid': fundo de uma cor só (bg); 'busy': foto ou arte até a borda. */
  kind: 'transparent' | 'solid' | 'busy'
  bg: Rgb | null
  /** O retângulo com o desenho, sem as margens de fundo. */
  box: { x: number; y: number; width: number; height: number }
  /** Desenho claro em fundo vazado (some no branco). */
  light: boolean
}

const dist = (a: Rgb, b: Rgb) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))

/** Lê os pixels RGBA (como getImageData devolve) e diz o fundo, o recorte e se o desenho é claro. */
export function analyseLogo(data: ArrayLike<number>, width: number, height: number): LogoShape {
  const px = (x: number, y: number) => { const i = (y * width + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]] }
  const corners = [px(0, 0), px(width - 1, 0), px(0, height - 1), px(width - 1, height - 1)]
  let kind: LogoShape['kind'] = 'busy'
  let bg: Rgb | null = null
  if (corners.every(c => c[3] < ALPHA_EMPTY)) kind = 'transparent'
  else if (corners.every(c => c[3] > 240)) {
    const first = corners[0].slice(0, 3) as Rgb
    if (corners.every(c => dist(c.slice(0, 3) as Rgb, first) <= SAME_COLOUR / 2)) {
      kind = 'solid'
      bg = [0, 1, 2].map(k => Math.round(corners.reduce((s, c) => s + c[k], 0) / 4)) as Rgb
    }
  }
  const full = { x: 0, y: 0, width, height }
  if (kind === 'busy') return { kind, bg, box: full, light: false }
  let minX = width, minY = height, maxX = -1, maxY = -1, lumaSum = 0, weight = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = px(x, y)
      const ink = kind === 'transparent' ? a >= ALPHA_EMPTY : a >= ALPHA_EMPTY && dist([r, g, b], bg as Rgb) > SAME_COLOUR
      if (!ink) continue
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
      lumaSum += (0.299 * r + 0.587 * g + 0.114 * b) * a
      weight += a
    }
  }
  if (maxX < 0) return { kind, bg, box: full, light: false }
  const light = kind === 'transparent' && weight > 0 && lumaSum / weight > LIGHT_LUMA
  return { kind, bg, box: { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }, light }
}
