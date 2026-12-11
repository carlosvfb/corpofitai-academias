'use client'
// Lê o QR de entrada do aluno na catraca de duas formas:
// - leitor USB de QR, o comum na recepção: ele "digita" o código e um Enter no campo, que fica focado;
// - câmera (webcam ou celular): o detector do próprio navegador quando há (Chrome no Android e no
//   Mac), senão o jsQR (Apache-2.0), carregado só quando a câmera é ligada.
// Cada leitura nova vai para `onCode`; quem confere e libera é a API.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { shouldSubmit } from '@/lib/qr-scan.ts'

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
const SCAN_EVERY_MS = 250

export default function QrReader({ onCode, busy }: { onCode: (code: string) => void; busy: boolean }) {
  const [typed, setTyped] = useState('')
  const [camera, setCamera] = useState(false)
  const [camError, setCamError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const last = useRef<{ code: string; at: number } | null>(null)
  const onCodeRef = useRef(onCode)
  useEffect(() => { onCodeRef.current = onCode }, [onCode])

  const take = (code: string) => {
    const now = Date.now()
    if (!shouldSubmit(last.current, code, now)) return false
    last.current = { code: code.trim(), at: now }
    onCodeRef.current(code.trim())
    return true
  }

  useEffect(() => { if (!busy) input.current?.focus() }, [busy])

  useEffect(() => {
    if (!camera) return
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    let alive = true
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        if (!alive || !video.current) return
        video.current.srcObject = stream
        await video.current.play()
        const Native = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector
        const detector: Detector | null = Native ? new Native({ formats: ['qr_code'] }) : null
        const jsQR = detector ? null : (await import('jsqr')).default
        const loop = async () => {
          if (!alive || !video.current || !ctx) return
          const v = video.current
          if (v.videoWidth) {
            canvas.width = v.videoWidth; canvas.height = v.videoHeight
            ctx.drawImage(v, 0, 0)
            try {
              if (detector) {
                const found = await detector.detect(canvas)
                if (found[0]?.rawValue) take(found[0].rawValue)
              } else if (jsQR) {
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
                const found = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
                if (found?.data) take(found.data)
              }
            } catch { /* um quadro que não deu para ler: o próximo tenta de novo */ }
          }
          timer = setTimeout(loop, SCAN_EVERY_MS)
        }
        loop()
      } catch {
        if (alive) { setCamError('Não foi possível abrir a câmera. Confira a permissão do navegador.'); setCamera(false) }
      }
    }
    setCamError('')
    start()
    return () => {
      alive = false
      if (timer) clearTimeout(timer)
      stream?.getTracks().forEach(t => t.stop())
    }
  // take reads only refs, so the camera loop does not restart on every render
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera])

  function submitTyped(e: FormEvent) {
    e.preventDefault()
    take(typed)
    setTyped('')
  }

  return (
    <div className="qr-reader">
      <form onSubmit={submitTyped}>
        <div className="field">
          <label htmlFor="qr-in">QR do aluno</label>
          <input id="qr-in" ref={input} className="input" autoComplete="off" spellCheck={false} value={typed}
            onChange={e => setTyped(e.target.value)} placeholder="Aponte o leitor para o QR do app" disabled={busy} />
        </div>
      </form>
      <button type="button" className="btn btn-block" onClick={() => setCamera(c => !c)}>
        {camera ? 'Desligar a câmera' : 'Ler com a câmera'}
      </button>
      {camError && <p className="sub" role="alert">{camError}</p>}
      {camera && <video ref={video} className="qr-video" muted playsInline aria-label="Câmera lendo o QR" />}
    </div>
  )
}
