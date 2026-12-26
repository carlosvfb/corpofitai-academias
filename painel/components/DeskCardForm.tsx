'use client'
// O cartão do aluno, digitado pela recepção. Número, validade e código de segurança são campos
// seguros do Mercado Pago (iframes do MercadoPago.js, com a chave pública da academia): o painel
// e o servidor nunca veem o cartão, só um token de uso único que vira a assinatura mensal.
import { useEffect, useRef, useState } from 'react'
import { formatBRL } from '@/lib/money.ts'

const SDK_URL = 'https://sdk.mercadopago.com/js/v2'

type CardFormData = { token?: string }
type CardForm = { getCardFormData: () => CardFormData; unmount: () => void; submit?: () => void }
type MercadoPagoCtor = new (key: string, opts: { locale: string }) => { cardForm: (cfg: unknown) => CardForm }
declare global { interface Window { MercadoPago?: MercadoPagoCtor } }

function loadSdk(): Promise<MercadoPagoCtor> {
  if (window.MercadoPago) return Promise.resolve(window.MercadoPago)
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SDK_URL}"]`)
    const s = existing || Object.assign(document.createElement('script'), { src: SDK_URL, async: true })
    s.addEventListener('load', () => (window.MercadoPago ? resolve(window.MercadoPago) : reject(new Error('sdk'))))
    s.addEventListener('error', () => reject(new Error('sdk')))
    if (!existing) document.head.appendChild(s)
  })
}

type Props = { publicKey: string; amountCents: number; studentName: string; onToken: (token: string) => Promise<void>; onCancel: () => void }

export default function DeskCardForm({ publicKey, amountCents, studentName, onToken, onCancel }: Props) {
  const formRef = useRef<CardForm | null>(null)
  const sending = useRef(false)
  const tokenRef = useRef(onToken)
  tokenRef.current = onToken
  const [state, setState] = useState<'loading' | 'ready' | 'sending' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let alive = true
    loadSdk().then(MP => {
      if (!alive) return
      const mp = new MP(publicKey, { locale: 'pt-BR' })
      formRef.current = mp.cardForm({
        amount: (amountCents / 100).toFixed(2),
        iframe: true,
        form: {
          id: 'mp-desk-form',
          cardNumber: { id: 'mp-desk__cardNumber', placeholder: '0000 0000 0000 0000' },
          expirationDate: { id: 'mp-desk__expirationDate', placeholder: 'MM/AA' },
          securityCode: { id: 'mp-desk__securityCode', placeholder: 'CVV' },
          cardholderName: { id: 'mp-desk__cardholderName' },
          issuer: { id: 'mp-desk__issuer' },
          installments: { id: 'mp-desk__installments' },
          identificationType: { id: 'mp-desk__identificationType' },
          identificationNumber: { id: 'mp-desk__identificationNumber' }
        },
        callbacks: {
          onFormMounted: (err: unknown) => { if (!alive) return; if (err) { setState('error'); setMessage('Não deu para abrir o formulário do Mercado Pago. Feche e tente de novo.') } else setState('ready') },
          onSubmit: async (event: Event) => {
            event.preventDefault()
            if (sending.current) return
            const token = formRef.current?.getCardFormData().token || ''
            if (!token) { setMessage('Confira os dados do cartão.'); return }
            sending.current = true; setState('sending'); setMessage('')
            try { await tokenRef.current(token) } catch (e) { setState('ready'); setMessage((e as Error).message) } finally { sending.current = false }
          }
        }
      })
    }).catch(() => { if (alive) { setState('error'); setMessage('Não deu para carregar o Mercado Pago. Confira a internet e tente de novo.') } })
    return () => { alive = false; try { formRef.current?.unmount() } catch { /* já desmontado */ } formRef.current = null }
  }, [publicKey, amountCents])

  const secure = { height: 42, padding: '0 12px', border: '1px solid var(--line)', borderRadius: 'var(--radius-sm)', background: 'var(--panel, transparent)' }
  return (
    <div data-mp-subscriptions-page="without-plan-authorized">
      <p className="muted" style={{ marginTop: 0 }}>Débito automático de <strong>{formatBRL(amountCents)}</strong> por mês para {studentName}. A primeira cobrança é feita agora, as próximas no mesmo dia de cada mês.</p>
      <form id="mp-desk-form">
        <div className="field"><span className="label" id="mp-desk-num-l">Número do cartão</span><div id="mp-desk__cardNumber" data-mp-secure-field="cardNumber" role="group" aria-labelledby="mp-desk-num-l" style={secure} /></div>
        <div className="grid grid-2" style={{ gap: 12 }}>
          <div className="field"><span className="label" id="mp-desk-exp-l">Validade (MM/AA)</span><div id="mp-desk__expirationDate" data-mp-secure-field="expirationDate" role="group" aria-labelledby="mp-desk-exp-l" style={secure} /></div>
          <div className="field"><span className="label" id="mp-desk-cvv-l">Código de segurança</span><div id="mp-desk__securityCode" data-mp-secure-field="securityCode" role="group" aria-labelledby="mp-desk-cvv-l" style={secure} /></div>
        </div>
        <div className="field"><label htmlFor="mp-desk__cardholderName">Nome impresso no cartão</label><input id="mp-desk__cardholderName" className="input" autoComplete="off" required /></div>
        <div className="field"><label htmlFor="mp-desk__identificationNumber">CPF do titular do cartão</label><input id="mp-desk__identificationNumber" className="input" inputMode="numeric" autoComplete="off" required /></div>
        <select hidden aria-hidden="true" tabIndex={-1} id="mp-desk__issuer" data-mp-sdk-required-field="issuer" />
        <select hidden aria-hidden="true" tabIndex={-1} id="mp-desk__installments" data-mp-sdk-required-field="installments" />
        <select hidden aria-hidden="true" tabIndex={-1} id="mp-desk__identificationType" data-mp-sdk-required-field="identificationType" />
        {message && <div className="notice notice-error" role="alert">{message}</div>}
        <div className="actions" style={{ display: 'flex', gap: 8 }}>
          <button type="submit" className="btn btn-primary" data-mp-subscription-cta="without-plan-authorized" disabled={state !== 'ready'}>{state === 'loading' ? 'Abrindo…' : state === 'sending' ? 'Ativando…' : 'Ativar débito automático'}</button>
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={state === 'sending'}>Cancelar</button>
        </div>
        <p className="muted" style={{ fontSize: 12, marginBottom: 0 }}>Os dados do cartão vão direto para o Mercado Pago. O sistema não guarda nem vê o número do cartão.</p>
      </form>
    </div>
  )
}
