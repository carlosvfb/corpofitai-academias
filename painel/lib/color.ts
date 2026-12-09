// Cor do texto sobre a cor da marca de cada academia: escuro em marcas claras, branco nas escuras.
export function inkFor(hex: string | undefined): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return '#10140a'
  const n = parseInt(m[1], 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.36 ? '#10140a' : '#ffffff'
}

export const brandOr = (hex: string | undefined, fallback: string) => (/^#[0-9a-f]{6}$/i.test(hex || '') ? hex as string : fallback)
