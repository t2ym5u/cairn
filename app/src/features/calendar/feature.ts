import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'

export const calendar: Fonctionnalite = {
  id: 'calendar',
  label: 'calendar.label',
  description: 'calendar.description',
  permissions: ['http:default'],
  // Contributed to the agenda view, which merges feeds with the vault's own
  // deadlines: a note section would be the wrong place entirely.
  messages: { fr, en },
}
