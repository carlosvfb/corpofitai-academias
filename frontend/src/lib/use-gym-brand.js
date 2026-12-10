// React side of lib/gym-brand.js: the stored brand at once, then the fresh one from the server.
// One request per app start, shared by every screen that asks (App for the colour and title,
// Login for the logo and name).
import { useEffect, useState } from 'react'
import { loadGymBrand, readStoredBrand } from './gym-brand.js'
import { setAppBrand } from './app-brand.js'
import { preloadBrandLogo } from './card-draw.js'

const applyBrand = b => { setAppBrand(b); if (b?.logoUrl) preloadBrandLogo(b.logoUrl) }

let pending = null
const storage = () => { try { return window.localStorage } catch { return null } }

// The stored brand counts from the first render on, so no screen flashes openGym first.
{ const s = storage(); if (s) applyBrand(readStoredBrand(s)) }

export function useGymBrand() {
  const [brand, setBrand] = useState(() => { const s = storage(); return s ? readStoredBrand(s) : null })
  useEffect(() => {
    const s = storage()
    if (!s || typeof window.fetch !== 'function') return undefined
    pending ||= loadGymBrand({ search: window.location.search, storage: s, fetch: window.fetch.bind(window) })
    let live = true
    pending.then(b => { applyBrand(b); if (live) setBrand(b) })
    return () => { live = false }
  }, [])
  return brand
}
