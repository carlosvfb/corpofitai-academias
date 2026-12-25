// A gym's app offers its own newer APK (built in the panel, "Gerar APK"): the version the gym
// publishes (lib/gym-brand.js) against the one installed. Pure, so the rule has a test beside it.

export const DISMISS_KEY = 'corpofit_gym_update_dismissed'

/**
 * What to offer, or null: only in the native app, only with a download and its checksum, only when
 * the gym's version differs from the installed one and the student did not say "not now" to it.
 */
export function updateOffer(brand, installed, dismissed) {
  if (!brand || !brand.apkUrl || !brand.apkSha256 || !brand.version) return null
  if (!installed || installed === brand.version || dismissed === brand.version) return null
  return { version: brand.version, url: brand.apkUrl, sha256: brand.apkSha256 }
}
