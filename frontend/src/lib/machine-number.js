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

/** "Máquina 34", or with several "Máquinas 3 (Leg press 45°) ou 4": a number's name, when the gym gave one. */
export function machineNumberLabel(list, names) {
  if (!list?.length) return ''
  const one = n => (typeof names?.[n] === 'string' && names[n] ? `${n} (${names[n]})` : n)
  const all = list.map(one)
  return all.length === 1 ? `Máquina ${all[0]}` : `Máquinas ${all.slice(0, -1).join(', ')} ou ${all[all.length - 1]}`
}
