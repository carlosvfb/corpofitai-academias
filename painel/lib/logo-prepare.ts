'use client'
// Prepara no navegador o logo que o super-admin escolheu: qualquer imagem que o navegador abra (PNG,
// JPEG, WebP, SVG, GIF, de qualquer tamanho) vira um PNG de até 1024 px, ou WebP se o PNG passar de
// 1 MB. A transparência fica. Só o arquivo pronto vai ao Blob.
import { MAX_LOGO_BYTES } from './logo.ts'
import { fitSize, usableAsIs } from './logo-fit.ts'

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

/** O arquivo pronto para enviar, ou um erro com a mensagem para o super-admin. */
export async function prepareLogo(file: File): Promise<File> {
  const img = await loadImage(file)
  // SVG sem tamanho próprio aparece com 0 ou 150 px: desenha no tamanho máximo.
  const isSvg = file.type === 'image/svg+xml'
  const srcW = img.naturalWidth || 0, srcH = img.naturalHeight || 0
  if (!isSvg && usableAsIs(file.type, file.size, srcW, srcH)) return file
  const { width, height } = isSvg && (srcW < 512 || srcH < 512)
    ? fitSize(srcW || 1024, srcH || 1024, 1024)
    : fitSize(srcW, srcH)
  const scaleUp = isSvg && Math.max(width, height) < 1024 ? 1024 / Math.max(width, height) : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scaleUp)
  canvas.height = Math.round(height * scaleUp)
  if (!canvas.width || !canvas.height) throw new Error('Essa imagem não tem tamanho. Escolha outra.')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('O navegador não conseguiu preparar a imagem.')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const png = await toBlob(canvas, 'image/png')
  if (png && png.size <= MAX_LOGO_BYTES) return new File([png], 'logo.png', { type: 'image/png' })
  const webp = await toBlob(canvas, 'image/webp', 0.9)
  if (webp && webp.type === 'image/webp' && webp.size <= MAX_LOGO_BYTES) return new File([webp], 'logo.webp', { type: 'image/webp' })
  throw new Error('Mesmo reduzido, o logo passou de 1 MB. Use uma imagem mais simples.')
}
