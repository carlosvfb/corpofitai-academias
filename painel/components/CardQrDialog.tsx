'use client'
// O cartão do aluno pelo celular dele, no balcão: a recepção mostra o QR, o aluno aponta a câmera,
// entra no Mercado Pago com a conta dele e cadastra o cartão. É o caminho que o antifraude do
// Mercado Pago aprova (o comprador é conhecido); o cartão digitado pela recepção é recusado com
// frequência como risco alto. A tela confere sozinha e avisa quando o débito ligar.
import { useEffect, useRef, useState } from 'react'
import QrImage from '@/components/QrImage.tsx'
import { formatBRL } from '@/lib/money.ts'

const CHECK_EVERY_MS = 8000
const GIVE_UP_AFTER_MS = 10 * 60_000

type Props = { name: string; email: string; amountCents: number; link: string; active: boolean; check: () => Promise<void>; onClose: () => void; onCopy: () => void }

export default function CardQrDialog({ name, email, amountCents, link, active, check, onClose, onCopy }: Props) {
  const [checking, setChecking] = useState(false)
  const checkRef = useRef(check)
  checkRef.current = check

  // Confere sozinho de tempos em tempos enquanto a janela está aberta.
  useEffect(() => {
    if (active) return
    const started = Date.now()
    const id = setInterval(() => {
      if (Date.now() - started > GIVE_UP_AFTER_MS) { clearInterval(id); return }
      checkRef.current().catch(() => {})
    }, CHECK_EVERY_MS)
    return () => clearInterval(id)
  }, [active])

  async function checkNow() {
    setChecking(true)
    try { await checkRef.current() } finally { setChecking(false) }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={`Cartão de ${name} pelo celular`}>
      <div className="card" style={{ maxWidth: 520 }}>
        <h2 className="display">Cartão de {name}</h2>
        {active ? (
          <>
            <p className="notice notice-ok" role="status">Débito automático de {formatBRL(amountCents)} por mês ativado. O primeiro pagamento entra em instantes.</p>
            <button type="button" className="btn btn-primary" onClick={onClose}>Fechar</button>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0 16px' }}><QrImage value={link} label={`QR para ${name} cadastrar o cartão`} /></div>
            <ol style={{ lineHeight: 1.6, paddingLeft: 20, margin: '0 0 14px' }}>
              <li>Peça para o aluno apontar a câmera do celular para o QR.</li>
              <li>Ele entra no Mercado Pago com o e-mail <strong>{email}</strong> (o mesmo do cadastro) e cadastra o cartão. Débito de {formatBRL(amountCents)} por mês.</li>
              <li>Esta tela avisa sozinha quando o débito ligar.</li>
            </ol>
            <p className="muted" style={{ fontSize: 13 }}>O e-mail do cadastro está errado? Feche, corrija em Editar e abra de novo.</p>
            <div className="actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={checkNow} disabled={checking}>{checking ? 'Conferindo…' : 'Já cadastrou: conferir'}</button>
              <button type="button" className="btn" onClick={onCopy}>Copiar link</button>
              <button type="button" className="btn btn-ghost" onClick={onClose}>Fechar</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
