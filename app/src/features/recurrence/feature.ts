import type { Fonctionnalite } from '../types'
import en from './i18n/en'
import fr from './i18n/fr'

export const recurrence: Fonctionnalite = {
  id: 'recurrence',
  label: 'recurrence.label',
  description: 'recurrence.description',
  messages: { fr, en },
  // Contributed to the save path: a settled recurring note moves on. No
  // toggle — a note with no `recurrence` field is simply not concerned.
}
