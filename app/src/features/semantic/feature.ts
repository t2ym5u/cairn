import type { Fonctionnalite } from '../types'
import en from './i18n/en'
import fr from './i18n/fr'

export const semantic: Fonctionnalite = {
  id: 'semantic',
  label: 'semantic.label',
  description: 'semantic.description',
  reglage: 'rechercheSemantique',
  permissions: ['http:default'],
  messages: { fr, en },
  // Contributed to the search view and to the settings, not to a note.
}
