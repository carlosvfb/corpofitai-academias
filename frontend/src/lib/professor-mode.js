// The professor of a gym (CorpoFit panel, Equipe → Professor): in the gym's own app this account
// works only on the students' training (docs/TRAINERS.md screens), never as a student itself. The
// server says so in config.trainers.gymProfessor (api/gyms/trainers-bridge.js).
import { hasGymBrand } from './app-brand.js'

/** Whether this session runs the gym app as its professor. */
export const professorMode = (config, gymApp = hasGymBrand()) => !!gymApp && !!config?.trainers?.on && !!config.trainers.gymProfessor

// The professor's tabs, in order: their students, the routines they build to send, the exercise
// library, and Settings.
export const PROFESSOR_TABS = [
  { path: '/trainer', key: 'trainer', icon: 'person', label: 'Alunos' },
  { path: '/plan', key: 'plan', icon: 'calendar', label: 'Rotinas' },
  { path: '/library', key: 'library', icon: 'dumbbell', label: 'Exercícios' },
  { path: '/settings', key: 'settings', icon: 'gear', label: 'Ajustes' }
]
