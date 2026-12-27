// Gym apps: tell the gym a machine has a problem. Goes to the maintenance screen of the panel
// (lib/gym-maintenance.js reportMachine); the app never stops the machine itself.
import { useState } from 'react'
import { useUI } from '../store/useUI.js'
import { api } from '../lib/api.js'
import { appBrand } from '../lib/app-brand.js'
import { reportMachine } from '../lib/gym-maintenance.js'
import { refreshGymMaintenance } from '../lib/use-gym-maintenance.js'
import { Button } from './ui.jsx'

const MESSAGES = {
  invalid: 'Conte em poucas palavras o que está acontecendo.',
  forbidden: 'Só quem treina ou trabalha nesta academia pode avisar.',
  error: 'Não deu para enviar agora. Confira a internet e tente de novo.'
}

function MachineReport({ numbers, names, close }) {
  const [number, setNumber] = useState(numbers[0] || '')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [sent, setSent] = useState(false)

  async function send() {
    setBusy(true); setMsg('')
    const out = await reportMachine(api, appBrand()?.slug, { number, text })
    setBusy(false)
    if (out !== 'ok') { setMsg(MESSAGES[out] || MESSAGES.error); return }
    setSent(true)
    refreshGymMaintenance()
  }

  if (sent) return (
    <div style={{ display: 'grid', gap: 12 }}>
      <h3 style={{ margin: 0 }}>Aviso enviado</h3>
      <p style={{ margin: 0 }}>A manutenção da academia já recebeu. Obrigado por avisar.</p>
      <Button variant="primary" onClick={close}>Fechar</Button>
    </div>
  )
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <h3 style={{ margin: 0 }}>Avisar problema no aparelho</h3>
      {numbers.length > 1 && (
        <label style={{ display: 'grid', gap: 6 }}>
          <span className="small muted">Qual máquina</span>
          <select className="input" value={number} onChange={e => setNumber(e.target.value)}>
            {numbers.map(n => <option key={n} value={n}>Máquina {n}{names?.[n] ? ` (${names[n]})` : ''}</option>)}
          </select>
        </label>
      )}
      {numbers.length === 1 && <p className="small muted" style={{ margin: 0 }}>Máquina {number}{names?.[number] ? ` (${names[number]})` : ''}</p>}
      <textarea className="input" rows={3} maxLength={300} placeholder="Ex.: pino da carga solto, cabo desfiando, barulho estranho" aria-label="O que está acontecendo" value={text} onChange={e => setText(e.target.value)} />
      {msg && <p role="status" className="small" style={{ margin: 0 }}>{msg}</p>}
      <Button variant="primary" disabled={busy || !text.trim()} onClick={send}>{busy ? 'Enviando…' : 'Enviar aviso'}</Button>
    </div>
  )
}

export const machineReportSheet = (numbers, names) => useUI.getState().openSheet(close => <MachineReport numbers={numbers} names={names} close={close} />)
