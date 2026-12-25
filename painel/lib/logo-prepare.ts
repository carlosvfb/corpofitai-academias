'use client'
// Prepara no navegador o logo que o super-admin escolheu, para o ícone e a abertura do APK ficarem bons
// seja qual for o arquivo: qualquer imagem que o navegador abra (PNG, JPEG, WebP, SVG, GIF, de
// qualquer tamanho) é recortada no desenho, sem as margens vazias ou de fundo liso, e vira um PNG de
// até 1024 px (WebP se o PNG passar de 1 MB). Um desenho claro em fundo vazado ganha a cor da academia
// por trás, para não sumir no ícone branco. Regras em lib/logo-fit.ts.
import { MAX_LOGO_BYTES } from './logo.ts'
import { LOGO_MAX_PX, analyseLogo, fitSize } from './logo-fit.ts'

// Uma folga pequena em volta do desenho recortado, em fração do lado maior.
const MARGIN = 0.04

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não deu para abrir essa imagem. Use PNG, JPEG, WebP ou SVG.')) }
    img.src = url
  })
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality))

function canvas2d(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('O navegador não conseguiu preparar a imagem.')
  ctx.imageSmoothingQuality = 'high'
  return { canvas, ctx }
}

/** O arquivo pronto para enviar; `primary` é a cor da academia (fundo de um logo claro vazado). */
export async function prepareLogo(file: File, primary: string): Promise<File> {
  const img = await loadImage(file)
  // Um SVG sem tamanho próprio vem com 0 ou 150 px: é desenhado grande, ele não perde nitidez.
  const isSvg = file.type === 'image/svg+xml'
  let { width, height } = fitSize(img.naturalWidth || LOGO_MAX_PX, img.naturalHeight || LOGO_MAX_PX)
  if (isSvg && Math.max(width, height) < LOGO_MAX_PX) {
    const k = LOGO_MAX_PX / Math.max(width, height)
    width = Math.round(width * k); height = Math.round(height * k)
  }
  if (!width || !height) throw new Error('Essa imagem não tem tamanho. Escolha outra.')

  // 1. Desenha e lê os pixels para achar o fundo e o recorte.
  const src = canvas2d(width, height)
  src.ctx.drawImage(img, 0, 0, width, height)
  const shape = analyseLogo(src.ctx.getImageData(0, 0, width, height).data, width, height)

  // 2. Recorta no desenho com uma folga pequena, e amplia de novo até LOGO_MAX_PX se ficou pequeno.
  const pad = Math.round(Math.max(shape.box.width, shape.box.height) * MARGIN)
  const crop = shape.kind === 'busy' ? shape.box : {
    x: Math.max(0, shape.box.x - pad), y: Math.max(0, shape.box.y - pad),
    width: Math.min(width, shape.box.x + shape.box.width + pad) - Math.max(0, shape.box.x - pad),
    height: Math.min(height, shape.box.y + shape.box.height + pad) - Math.max(0, shape.box.y - pad)
  }
  const grow = Math.min(LOGO_MAX_PX / Math.max(crop.width, crop.height), isSvg ? Infinity : (img.naturalWidth || width) / width)
  const k = Math.max(1, grow)
  const out = canvas2d(Math.round(crop.width * k), Math.round(crop.height * k))
  if (shape.light) { out.ctx.fillStyle = primary; out.ctx.fillRect(0, 0, out.canvas.width, out.canvas.height) }
  // Do original, não do canvas reduzido, para não perder nitidez ao ampliar o recorte.
  const sx = (img.naturalWidth || width) / width, sy = (img.naturalHeight || height) / height
  out.ctx.drawImage(img, crop.x * sx, crop.y * sy, crop.width * sx, crop.height * sy, 0, 0, out.canvas.width, out.canvas.height)

  const png = await toBlob(out.canvas, 'image/png')
  if (png && png.size <= MAX_LOGO_BYTES) return new File([png], 'logo.png', { type: 'image/png' })
  const webp = await toBlob(out.canvas, 'image/webp', 0.92)
  if (webp && webp.type === 'image/webp' && webp.size <= MAX_LOGO_BYTES) return new File([webp], 'logo.webp', { type: 'image/webp' })
  throw new Error('Mesmo reduzido, o logo passou de 1 MB. Use uma imagem mais simples.')
}
