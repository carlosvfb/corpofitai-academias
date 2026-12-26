// The gym's contract and the health data choice, shown before anything else until they are decided
// (lib/gym-contract.js). Gym apps only, students only: a professor never sees it. For a minor, the
// guardian decides both (components/GuardianFields.jsx). Plain Portuguese, like the rest of the
// gym-only screens.
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api.js'
import { appBrand, appVersion } from '../lib/app-brand.js'
import { nativePlatform } from '../lib/mobile.js'
import { loadContract, acceptContract, applyHealth, applyRememberedHealth, guardianReady } from '../lib/gym-contract.js'
import { useStore } from '../store/useStore.js'
import { Button, Check } from './ui.jsx'
import GuardianFields from './GuardianFields.jsx'
import HealthChoice from './HealthChoice.jsx'

/** The pending decision for this account, or null. Re-checked when the account changes. */
export function useGymContract(enabled, slug, userId) {
  const [contract, setContract] = useState(null)
  useEffect(() => {
    setContract(null)
    if (!enabled || !slug) return undefined
    applyRememberedHealth()
    let live = true
    loadContract(api, slug).then(c => {
      if (!live || !c) return
      if (c.student) applyHealth({ granted: c.healthGranted, minor: c.minor, guardianName: c.guardianName })
      else applyHealth(null)
      if (c.pending) setContract(c)
    })
    return () => { live = false }
  }, [enabled, slug, userId])
  return [contract, setContract]
}

// The contract text with the gym's highlights: what sits between two pairs of asterisks shows in bold.
// The consumer code asks clauses that limit the student's rights to stand out (CDC art. 54, § 4).
export function contractParts(text) {
  return String(text || '').split(/\*\*([^*]+?)\*\*/).map((part, i) => (i % 2 ? { bold: true, text: part } : { bold: false, text: part })).filter(p => p.text)
}

/** Whether everything the screen asks for is filled in. */
export function readyToSend({ contract, readAll, agree, health, guardian }) {
  if (contract.needsContract && (!readAll || !agree)) return false
  if (contract.needsHealth && typeof health !== 'boolean') return false
  if (contract.minor && !guardianReady(guardian)) return false
  return true
}

export default function ContractScreen({ contract, slug, onAccepted, onReplaced }) {
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [readAll, setReadAll] = useState(!contract.needsContract)
  const [health, setHealth] = useState(null)
  const [guardian, setGuardian] = useState({ name: '', relation: '', confirm: false })
  const box = useRef(null)
  const gym = contract.gymName || appBrand()?.name || 'a academia'
  const user = useStore(s => s.user)

  // The text must be scrolled to the end before "Li e aceito" opens; a short one needs no scroll.
  const check = () => {
    const el = box.current
    if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setReadAll(true)
  }
  useEffect(() => { if (contract.needsContract) check() }, [contract.text])

  async function accept() {
    setBusy(true); setMsg('')
    const build = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : ''
    const platform = await nativePlatform().catch(() => '')
    const out = await acceptContract(api, slug, {
      version: contract.needsContract ? contract.version : undefined,
      health: contract.needsHealth ? health : undefined,
      guardian: contract.minor ? { name: guardian.name.trim(), relation: guardian.relation, confirm: true } : undefined,
      app: `v${appVersion(build)} ${platform || 'web'}`.trim()
    })
    if (out === 'ok') {
      if (contract.needsHealth) applyHealth({ granted: health, minor: contract.minor, guardianName: contract.guardianName })
      return onAccepted()
    }
    if (out === 'stale') {
      const fresh = await loadContract(api, slug)
      setBusy(false); setAgree(false); setReadAll(!fresh?.needsContract)
      if (fresh?.pending) { setMsg('A academia acabou de atualizar o contrato. Leia a versão nova.'); onReplaced(fresh) } else onAccepted()
      return
    }
    setBusy(false)
    setMsg(out === 'invalid' ? 'Confira os campos do responsável e tente de novo.' : 'Não deu para registrar agora. Confira a internet e tente de novo.')
  }

  const title = contract.needsContract ? `Contrato de ${gym}` : `Seus dados em ${gym}`
  const lead = contract.minor
    ? 'Como o aluno é menor de idade, quem lê e decide é o responsável.'
    : contract.needsContract ? 'Leia até o fim e aceite para usar o app.' : 'Antes de continuar, diga se autoriza o uso dos dados de saúde.'
  const ready = readyToSend({ contract, readAll, agree, health, guardian })

  return (
    <div id="app" style={{ display: 'flex', flexDirection: 'column', height: '100dvh', padding: 'calc(env(safe-area-inset-top) + 20px) 20px calc(env(safe-area-inset-bottom) + 20px)', gap: 14, boxSizing: 'border-box', overflowY: contract.needsContract ? 'hidden' : 'auto' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>{title}</h1>
        <p style={{ margin: '6px 0 0', color: 'var(--label-2)' }}>{lead}</p>
      </div>
      {contract.needsContract && (
        <div ref={box} onScroll={check} tabIndex={0} aria-label="Texto do contrato"
          style={{ flex: 1, minHeight: 160, overflowY: 'auto', whiteSpace: 'pre-wrap', fontSize: 'max(1rem, 16px)', lineHeight: 1.55, padding: 16, borderRadius: 14, background: 'var(--surface-2)', border: '1px solid var(--sep)', color: 'var(--label)' }}>
          {contractParts(contract.text).map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
          {(contract.needsHealth || contract.minor) && (
            <div style={{ display: 'grid', gap: 12, marginTop: 20, whiteSpace: 'normal' }}>
              {contract.needsHealth && <HealthChoice value={health} onChange={setHealth} minor={contract.minor} />}
              {contract.minor && <GuardianFields value={guardian} onChange={setGuardian} studentName={user?.name} expected={contract.guardianName} />}
            </div>
          )}
        </div>
      )}
      {!contract.needsContract && contract.needsHealth && <HealthChoice value={health} onChange={setHealth} minor={contract.minor} />}
      {!contract.needsContract && contract.minor && <GuardianFields value={guardian} onChange={setGuardian} studentName={user?.name} expected={contract.guardianName} />}
      {contract.needsContract && !readAll && <p style={{ margin: 0, color: 'var(--label-2)', fontSize: '.875rem' }}>Role o texto até o fim para continuar.</p>}
      {contract.needsContract && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, opacity: readAll ? 1 : 0.5 }}>
          <Check checked={agree} onChange={v => readAll && setAgree(v)} label="Li o contrato e concordo com ele" />
          <span onClick={() => readAll && setAgree(v => !v)}>Li o contrato e concordo com ele</span>
        </div>
      )}
      {msg && <p role="alert" style={{ margin: 0, color: 'var(--red, #ff453a)' }}>{msg}</p>}
      <Button variant="primary" disabled={!ready || busy} onClick={accept}>{busy ? 'Registrando…' : contract.needsContract ? 'Li e aceito' : 'Continuar'}</Button>
      {contract.needsContract && <Button variant="plain" disabled={busy} onClick={() => useStore.getState().signOut()}>Não aceito, sair da conta</Button>}
    </div>
  )
}
