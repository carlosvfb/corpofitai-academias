// Gym apps, on an exercise in the workout: the gym's maintenance stopped its machine. Says which one
// and until when; points to a working machine of the same type, or offers up to three exercises for
// the same muscle that the gym can do without it (lib/gym-maintenance.js). One tap swaps, keeping the
// slot's sets and reps (the same swap as a planned backup).
import { useMemo } from 'react'
import { useStore } from '../store/useStore.js'
import { appBrand } from '../lib/app-brand.js'
import { allExercises } from '../lib/exercises.js'
import { exAvailable } from '../lib/equipment.js'
import { exerciseNameText } from '../lib/format.js'
import { maintenanceFor, maintenanceText, blockedKinds, alternativesFor } from '../lib/gym-maintenance.js'
import { useGymMaintenance } from '../lib/use-gym-maintenance.js'
import Icon from './Icon.jsx'

export default function MaintenanceNotice({ ex, onSwapTo, onSwapPick, busy }) {
  const down = useGymMaintenance()
  const S = useStore(s => s.S)
  const brand = appBrand()
  const m = maintenanceFor(ex, brand, down)
  const alts = useMemo(() => {
    if (!m?.allDown) return []
    const blocked = blockedKinds(brand, down)
    return alternativesFor(ex, allExercises(S), blocked, c => exAvailable(S, c))
  }, [m?.allDown, ex?.id, down, S.equipProfiles, S.activeProfile])
  if (!m) return null
  const text = maintenanceText(m)
  return (
    <div className="exnote" role="status" style={{ borderInlineStart: '3px solid var(--orange, var(--yellow))', paddingInlineStart: 10 }}>
      <div style={{ fontWeight: 600 }}><Icon name="wrench" style={{ marginInlineEnd: 5, verticalAlign: '-2px' }} />{text.title}</div>
      <div className="small dim">{text.detail}</div>
      {m.allDown && (onSwapTo || onSwapPick) && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          {onSwapTo && alts.map(a => (
            <button key={a.id} type="button" className="btn sm" disabled={busy} onClick={() => onSwapTo(a.id)}>
              <Icon name="swap" />Trocar por {exerciseNameText(a)}
            </button>
          ))}
          {onSwapPick && <button type="button" className="btn sm plain" disabled={busy} onClick={onSwapPick}>{alts.length ? 'Outro exercício' : 'Escolher outro exercício'}</button>}
        </div>
      )}
    </div>
  )
}
