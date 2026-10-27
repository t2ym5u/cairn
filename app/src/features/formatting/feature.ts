import type { Fonctionnalite } from '../types'
import en from './i18n/en'
import fr from './i18n/fr'

export const formatting: Fonctionnalite = {
  id: 'formatting',
  label: 'formatting.label',
  description: 'formatting.description',
  reglage: 'formatageAuto',
  messages: { fr, en },
  // Contributed to the save path and to the note view, not as a section of
  // its own: a diagnostic belongs next to the note it concerns.
}
