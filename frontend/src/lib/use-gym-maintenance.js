// React side of lib/gym-maintenance.js: the stopped machines of the gym, kept fresh while the app is
// open (on start, every two minutes and each time the app comes back to the front). One shared copy
// for every exercise card. Outside a gym app it stays empty and asks nothing.
import { useEffect, useState } from 'react'
import { appBrand } from './app-brand.js'
import { loadMaintenance, storedMaintenance } from './gym-maintenance.js'

const EVERY_MS = 2 * 60 * 1000
const storage = () => { try { return window.localStorage } catch { return null } }
let current = storedMaintenance(storage())
let lastAt = 0
let pending = null
const listeners = new Set()

async function refresh(force = false) {
  const slug = appBrand()?.slug
  if (!slug || typeof window.fetch !== 'function') return
  if (!force && Date.now() - lastAt < EVERY_MS / 2) return
  pending ||= loadMaintenance({ slug, fetch: window.fetch.bind(window), storage: storage() })
    .then(down => { current = down; lastAt = Date.now(); listeners.forEach(fn => fn(down)) })
    .finally(() => { pending = null })
  return pending
}

export function useGymMaintenance() {
  const [down, setDown] = useState(current)
  useEffect(() => {
    if (!appBrand()?.slug) return undefined
    listeners.add(setDown)
    refresh()
    const timer = setInterval(() => refresh(true), EVERY_MS)
    const onShow = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', onShow)
    return () => { listeners.delete(setDown); clearInterval(timer); document.removeEventListener('visibilitychange', onShow) }
  }, [])
  return down
}

/** After a report or a swap: ask again now. */
export const refreshGymMaintenance = () => refresh(true)
