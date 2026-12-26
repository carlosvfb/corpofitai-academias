'use client'
// Um QR code desenhado no navegador (lean-qr, MIT, a mesma biblioteca do app do aluno), em preto
// sobre branco para qualquer câmera ler, mesmo no tema escuro do painel.
import { useEffect, useRef, useState } from 'react'

export default function QrImage({ value, size = 260, label }: { value: string; size?: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ok, setOk] = useState(false)
  useEffect(() => {
    let alive = true
    setOk(false)
    import('lean-qr').then(({ generate, correction }) => {
      if (!alive || !ref.current || !value) return
      generate(value, { minCorrectionLevel: correction.M }).toCanvas(ref.current, { on: [0, 0, 0, 255], off: [255, 255, 255, 255], padX: 3, padY: 3 })
      setOk(true)
    }).catch(() => { if (alive) setOk(false) })
    return () => { alive = false }
  }, [value])
  return (
    <div style={{ width: size, height: size, background: '#fff', borderRadius: 12, padding: 8, display: 'grid', placeItems: 'center' }}>
      <canvas ref={ref} role="img" aria-label={label} style={{ width: '100%', height: '100%', imageRendering: 'pixelated', display: ok ? 'block' : 'none' }} />
      {!ok && <span style={{ color: '#555', fontSize: 13 }}>Gerando o QR…</span>}
    </div>
  )
}
