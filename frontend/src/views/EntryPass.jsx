import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api.js'
import { t } from '../lib/i18n.js'
import { appBrand } from '../lib/app-brand.js'
import { accessLine, nextFetchMs, passError, passExpired } from '../lib/entry-pass-view.js'
import Icon from '../components/Icon.jsx'
import QrCanvas from '../components/QrCanvas.jsx'

// The gym's entry pass, in place of the openGym card wallet (views/CheckIn.jsx) in a gym's own
// app. The QR is signed by the server for this student of this gym and is only good for a minute
// (api/gyms/entry-pass.js), so the screen fetches a fresh one every few seconds while it is open
// and the turnstile screen of the gym's panel reads it. Under it, whether the turnstile will let
// them in: the same rule the turnstile uses (active, this month paid).
//
// Gym apps run in pt-BR only, so the texts here are Portuguese as they are (lib/entry-pass-view.js).
export default function EntryPass() {
  const nav = useNavigate()
  const slug = appBrand()?.slug || ''
  const [pass, setPass] = useState(null)
  const [error, setError] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const timer = useRef(null)

  useEffect(() => {
    let alive = true
    const schedule = (ms) => { clearTimeout(timer.current); timer.current = setTimeout(load, ms) }
    async function load() {
      try {
        const p = await api(`/api/academia/passe?gym=${encodeURIComponent(slug)}`)
        if (!alive) return
        setPass(p); setError(null)
        schedule(nextFetchMs(p, Date.now()))
      } catch (e) {
        if (!alive) return
        setError(passError(e))
        schedule(nextFetchMs(null, Date.now()))
      }
    }
    // Back on screen after the phone slept or the app was in the background: a new QR at once.
    const onShow = () => { if (document.visibilityState === 'visible') load() }
    load()
    document.addEventListener('visibilitychange', onShow)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => { alive = false; clearTimeout(timer.current); clearInterval(tick); document.removeEventListener('visibilitychange', onShow) }
  }, [slug])

  const expired = passExpired(pass, now)
  const line = pass && accessLine(pass.access)
  const left = pass ? Math.max(0, Math.ceil((pass.expiresAt - now) / 1000)) : 0

  return <div className="narrow">
    <div className="hdr">
      <button className="iconbtn" data-back="/home" onClick={() => nav('/home')} aria-label={t('Home')}><Icon name="chevronLeft" /></button>
      <div style={{ flex: 1, marginInlineStart: 12 }}>
        <h1>Entrada</h1>
        <div className="sub">{appBrand()?.name || 'Academia'}</div>
      </div>
    </div>

    <div className="ep-card">
      {pass && <div className="ep-name">{pass.name}</div>}
      <div className={'ci-qr-plate ep-plate' + (expired ? ' ep-stale' : '')}>
        {pass ? <QrCanvas value={pass.token} fmt="qrcode" size={250} /> : <div className="ep-empty" />}
      </div>
      {pass && !error && <div className="ep-timer">{expired ? 'Atualizando…' : `Muda sozinho · válido por ${left}s`}</div>}
      {line && <div className={`ep-status ep-${line.tone}`} role="status">
        <Icon name={line.tone === 'ok' ? 'check' : 'info'} />
        <div><strong>{line.title}</strong><span>{line.sub}</span></div>
      </div>}
      {error && <div className="ep-status ep-bad" role="alert">
        <Icon name="info" />
        <div><strong>{error.title}</strong><span>{error.sub}</span></div>
      </div>}
    </div>

    <p className="muted small" style={{ textAlign: 'center', lineHeight: 1.5, marginTop: 16 }}>
      Mostre este QR na recepção ou na catraca. Ele muda a cada poucos segundos, então um print não abre a catraca.
    </p>
  </div>
}
