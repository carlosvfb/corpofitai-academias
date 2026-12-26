// The gym's contract with the student (api/gyms/contract.js). The gym writes it in the panel; the
// student reads it and accepts it in the app, at first access and again for every new version.
// A failed check never locks the student out: offline, or with the server down, the app opens and
// asks again next time. The server is the one that records each acceptance.

const path = slug => `/api/academia/meu-contrato?gym=${encodeURIComponent(slug)}`

/** What the server says: { pending: true, version, text, gymName } or { pending: false }. Null on failure. */
export async function loadContract(api, slug) {
  if (!slug) return { pending: false }
  try {
    const out = await api(path(slug))
    if (!out || out.pending !== true) return { pending: false }
    if (!Number.isInteger(out.version) || typeof out.text !== 'string' || !out.text) return { pending: false }
    return { pending: true, version: out.version, text: out.text, gymName: typeof out.gymName === 'string' ? out.gymName : '', updatedAt: Number(out.updatedAt) || 0 }
  } catch {
    return null
  }
}

/** Accepts the version read. 'stale' when the gym changed the text meanwhile (read the new one).
 *  `app` ("v1.4.6 android") goes into the gym's proof of the acceptance, beside the IP and phone. */
export async function acceptContract(api, slug, version, app = '') {
  try {
    await api(`/api/academia/meu-contrato/aceitar?gym=${encodeURIComponent(slug)}`, { method: 'POST', body: JSON.stringify(app ? { version, app: String(app).slice(0, 60) } : { version }) })
    return 'ok'
  } catch (e) {
    return e?.status === 409 ? 'stale' : 'error'
  }
}
