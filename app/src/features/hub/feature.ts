import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'

export const hub: Fonctionnalite = {
  id: 'hub',
  label: 'hub.label',
  description: 'hub.description',
  reglage: 'blocsHub',
  messages: { fr, en },
  // Same shape as the diagrams: a fenced-block renderer.
}
