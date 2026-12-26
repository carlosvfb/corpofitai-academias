// Which numbered machine to use for an exercise, in a gym app: the manager numbers the machines in
// the panel (api/gyms/kit.js cleanNumbers) and sticks the label on each one, and the workout shows
// "Máquina 34" on the exercise. Machine exercises are matched by the machine they need
// (machine-kinds.js), cables, benches and cardio by their equipment.
import { machineKindOf } from './machine-kinds.js'

export function machineNumbersOf(ex, brand) {
  const numbers = brand?.kit?.numbers
  if (!ex || !numbers || typeof numbers !== 'object') return []
  const key = machineKindOf(ex) || ex.eq
  const list = key ? numbers[key] : null
  return Array.isArray(list) ? list.filter(n => typeof n === 'string' && n) : []
}

export function machineNumberLabel(list) {
  if (!list?.length) return ''
  return list.length === 1 ? `Máquina ${list[0]}` : `Máquinas ${list.slice(0, -1).join(', ')} ou ${list[list.length - 1]}`
}
