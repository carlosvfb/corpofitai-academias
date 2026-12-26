// Settings → Dados de saúde, gym apps only: the student (or, for a minor, the guardian) gives or
// takes back the health data authorisation at any time (LGPD arts. 8 § 5 and 11). Refusing keeps the
// app working without weigh-ins, measurements, photos and the health apps.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api.js'
import { appVersion } from '../lib/app-brand.js'
import { nativePlatform } from '../lib/mobile.js'
import { useGymBrand } from '../lib/use-gym-brand.js'
import { rememberedHealth, applyHealth, setHealthConsent, guardianReady } from '../lib/gym-contract.js'
import { useStore } from '../store/useStore.js'
import { Button } from '../components/ui.jsx'
import GuardianFields from '../components/GuardianFields.jsx'
import { HEALTH_TEXT } from '../components/HealthChoice.jsx'

export default function HealthConsent() {
  const nav = useNavigate()
  const brand = useGymBrand()
  const user = useStore(s => s.user)
  const [known, setKnown] = useState(rememberedHealth())
  const [guardian, setGuardian] = useState({ name: '', relation: '', confirm: false })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const granted = known?.granted === true
  const minor = !!known?.minor

  async function change(next) {
    if (minor && !guardianReady(guardian)) { setMsg('O responsável precisa preencher e confirmar antes.'); return }
    setBusy(true); setMsg('')
    const build = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : ''
    const platform = await nativePlatform().catch(() => '')
    const out = await setHealthConsent(api, brand?.slug, { health: next, guardian: minor ? { ...guardian, name: guardian.name.trim() } : undefined, app: `v${appVersion(build)} ${platform || 'web'}` })
    setBusy(false)
    if (out !== 'ok') { setMsg(out === 'invalid' ? 'Confira os campos do responsável.' : 'Não deu para salvar agora. Confira a internet e tente de novo.'); return }
    const state = { granted: next, minor, guardianName: known?.guardianName || '' }
    applyHealth(state); setKnown(state)
    setMsg(next ? 'Autorizado. Peso, medidas, fotos e apps de saúde estão ligados.' : 'Autorização retirada. Essas partes ficam desligadas e o Coach não recebe mais esses dados.')
  }

  return (
    <div className="page" style={{ padding: 'calc(env(safe-area-inset-top) + 16px) 20px 40px', display: 'grid', gap: 14 }}>
      <Button variant="plain" onClick={() => nav(-1)}>Voltar</Button>
      <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Dados de saúde</h1>
      <p style={{ margin: 0, fontSize: '1rem', lineHeight: 1.5 }}>{HEALTH_TEXT}</p>
      <p style={{ margin: 0 }}><strong>Agora:</strong> {granted ? 'autorizado' : known?.granted === false ? 'não autorizado' : 'sem resposta'}</p>
      {minor && <GuardianFields value={guardian} onChange={setGuardian} studentName={user?.name} expected={known?.guardianName} />}
      {msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
      {granted
        ? <Button variant="plain" disabled={busy} onClick={() => change(false)}>{busy ? 'Salvando…' : 'Retirar a autorização'}</Button>
        : <Button variant="primary" disabled={busy} onClick={() => change(true)}>{busy ? 'Salvando…' : 'Autorizar'}</Button>}
      <p style={{ margin: 0, color: 'var(--label-2)', fontSize: '.875rem' }}>Retirar a autorização não apaga o que já foi guardado. Para apagar, peça à academia.</p>
    </div>
  )
}
