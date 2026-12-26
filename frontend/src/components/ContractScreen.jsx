// The gym's contract, shown before anything else until the student accepts it (lib/gym-contract.js).
// Gym apps only, students only: a professor never sees it. Plain Portuguese, like the rest of the
// gym-only screens.
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api.js'
import { appBrand, appVersion } from '../lib/app-brand.js'
import { nativePlatform } from '../lib/mobile.js'
import { loadContract, acceptContract } from '../lib/gym-contract.js'
import { useStore } from '../store/useStore.js'
import { Button, Check } from './ui.jsx'

/** The pending contract for this account, or null. Re-checked when the account changes. */
export function useGymContract(enabled, slug, userId) {
  const [contract, setContract] = useState(null)
  useEffect(() => {
    setContract(null)
    if (!enabled || !slug) return undefined
    let live = true
    loadContract(api, slug).then(c => { if (live && c?.pending) setContract(c) })
    return () => { live = false }
  }, [enabled, slug, userId])
  return [contract, setContract]
}

export default function ContractScreen({ contract, slug, onAccepted, onReplaced }) {
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [readAll, setReadAll] = useState(false)
  const box = useRef(null)
  const gym = contract.gymName || appBrand()?.name || 'a academia'

  // The text must be scrolled to the end before "Li e aceito" opens; a short one needs no scroll.
  const check = () => {
    const el = box.current
    if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setReadAll(true)
  }
  useEffect(check, [contract.text])

  async function accept() {
    setBusy(true); setMsg('')
    const build = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : ''
    const platform = await nativePlatform().catch(() => '')
    const out = await acceptContract(api, slug, contract.version, `v${appVersion(build)} ${platform || 'web'}`.trim())
    if (out === 'ok') return onAccepted()
    if (out === 'stale') {
      const fresh = await loadContract(api, slug)
      setBusy(false); setAgree(false); setReadAll(false)
      if (fresh?.pending) { setMsg('A academia acabou de atualizar o contrato. Leia a versão nova.'); onReplaced(fresh) } else onAccepted()
      return
    }
    setBusy(false)
    setMsg('Não deu para registrar o aceite agora. Confira a internet e tente de novo.')
  }

  return (
    <div id="app" style={{ display: 'flex', flexDirection: 'column', height: '100dvh', padding: 'calc(env(safe-area-inset-top) + 20px) 20px calc(env(safe-area-inset-bottom) + 20px)', gap: 14, boxSizing: 'border-box' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Contrato de {gym}</h1>
        <p style={{ margin: '6px 0 0', color: 'var(--label-2)' }}>Leia até o fim e aceite para usar o app.</p>
      </div>
      <div ref={box} onScroll={check} tabIndex={0} aria-label="Texto do contrato"
        style={{ flex: 1, overflowY: 'auto', whiteSpace: 'pre-wrap', lineHeight: 1.55, padding: 16, borderRadius: 14, background: 'var(--surface-2)', border: '1px solid var(--sep)', color: 'var(--label)' }}>
        {contract.text}
      </div>
      {!readAll && <p style={{ margin: 0, color: 'var(--label-2)', fontSize: '.875rem' }}>Role o texto até o fim para continuar.</p>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, opacity: readAll ? 1 : 0.5 }}>
        <Check checked={agree} onChange={v => readAll && setAgree(v)} label="Li o contrato e concordo com ele" />
        <span onClick={() => readAll && setAgree(v => !v)}>Li o contrato e concordo com ele</span>
      </div>
      {msg && <p role="alert" style={{ margin: 0, color: 'var(--red, #ff453a)' }}>{msg}</p>}
      <Button variant="primary" disabled={!readAll || !agree || busy} onClick={accept}>{busy ? 'Registrando…' : 'Li e aceito'}</Button>
      <Button variant="plain" disabled={busy} onClick={() => useStore.getState().signOut()}>Não aceito, sair da conta</Button>
    </div>
  )
}
