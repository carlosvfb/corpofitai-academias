#!/usr/bin/env node
// Fails when exercise media is tracked by git. The Gym visual licence allows 180 px files in the
// repository only, and this project does not publish them, so media stays on the build machine.
//
//   node scripts/check-no-tracked-media.mjs
import { execFileSync } from 'node:child_process'

export const MEDIA_PATHS = ['catalogue/media/', 'frontend/public/exercise-media/']

export function trackedMedia(files) {
  return files.filter(f => MEDIA_PATHS.some(p => f.replace(/\\/g, '/').startsWith(p)))
}

if (process.argv[1] && process.argv[1].endsWith('check-no-tracked-media.mjs')) {
  const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean)
  const bad = trackedMedia(files)
  if (bad.length) {
    console.error(`${bad.length} exercise media file(s) are tracked by git. Untrack them with git rm --cached:`)
    for (const f of bad.slice(0, 20)) console.error('  ' + f)
    process.exit(1)
  }
  console.log('No exercise media is tracked by git.')
}
