import type { Fonctionnalite } from '../types'
import en from './i18n/en'
import fr from './i18n/fr'

export const housekeeping: Fonctionnalite = {
  id: 'housekeeping',
  label: 'housekeeping.label',
  description: 'housekeeping.description',
  messages: { fr, en },
  // A view of its own: housekeeping is something one sits down to do, not
  // something that happens beside a note.
}
