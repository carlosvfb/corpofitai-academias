// A gym's app, when the gym published a newer APK ("Gerar APK" in the panel): one card on Home that
// downloads it inside the app, checks its SHA-256 and opens Android's installer over the old one
// (lib/update.js downloadAndInstall, the same installer the openGym APK uses). Plain pt-BR text, as
// every gym-only screen.
import { useEffect, useState } from 'react'
import { useGymBrand } from '../lib/use-gym-brand.js'
import { nativeShell } from '../lib/native-shell.js'
import { updateOffer, DISMISS_KEY } from '../lib/gym-update.js'
import { downloadAndInstall } from '../lib/update.js'
import { Button } from './ui.jsx'

const readDismissed = () => { try { return localStorage.getItem(DISMISS_KEY) } catch { return null } }

export default function GymUpdateBanner() {
  const brand = useGymBrand()
  const [installed, setInstalled] = useState(null)
  const [dismissed, setDismissed] = useState(readDismissed)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!nativeShell()) return undefined
    let live = true
    import('@capacitor/app').then(({ App }) => App.getInfo()).then(i => { if (live) setInstalled(i?.version || '') }).catch(() => {})
    return () => { live = false }
  }, [])

  const offer = updateOffer(brand, installed, dismissed)
  if (!offer) return null

  const install = async () => {
    setError(''); setProgress(0)
    try {
      await downloadAndInstall(offer.url, offer.sha256, (got, total) => setProgress(total ? Math.round((got / total) * 100) : null))
    } catch {
      setError('Não foi possível baixar a atualização. Confira a internet e tente de novo.')
    } finally { setProgress(null) }
  }
  const later = () => { try { localStorage.setItem(DISMISS_KEY, offer.version) } catch { /* private mode */ } setDismissed(offer.version) }

  return <div className="card gym-update" role="status">
    <div className="gym-update-title">Nova versão do app disponível</div>
    <div className="sub">A academia publicou uma atualização. Ela instala por cima, sem perder seus treinos.</div>
    {error && <div className="sub gym-update-error">{error}</div>}
    <div className="row" style={{ gap: 8, marginTop: 10 }}>
      <Button size="sm" onClick={install} disabled={progress !== null}>{progress !== null ? `Baixando ${progress}%` : 'Atualizar agora'}</Button>
      <Button size="sm" variant="ghost" onClick={later} disabled={progress !== null}>Agora não</Button>
    </div>
  </div>
}
