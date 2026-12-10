// The brand the app shows: the gym's (lib/gym-brand.js) when this app belongs to one, else openGym.
// Plain module state, set at start from the stored brand and again when the fresh one arrives
// (lib/use-gym-brand.js). t() runs every translated text through brandText(), so each "openGym"
// on a screen, in a PDF or on a share card reads as the gym's app name.

let current = null

export const setAppBrand = b => { current = b && typeof b === 'object' ? b : null }
export const appBrand = () => current
export const hasGymBrand = () => !!current

/** The name the app goes by: the short name under the icon, else the gym's own name. */
export const appName = () => current?.appName || current?.name || 'openGym'

/** The version to show: the one the super-admin published for this gym's app, else the build's. */
export const appVersion = build => current?.version || build

// "openGym" as a word, not inside a link, a path or a file name (github.com/.../openGym, openGym-backup).
const WORD = /(?<![\w./-])openGym(?![\w-])/g

export const brandText = s => (current && typeof s === 'string' ? s.replace(WORD, appName()) : s)
