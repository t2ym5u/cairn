import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'

export const diagrams: Fonctionnalite = {
  id: 'diagrams',
  label: 'diagrams.label',
  description: 'diagrams.description',
  reglage: 'diagrammes',
  messages: { fr, en },
  // Contributes a renderer for a fenced block, not a note section: the register
  // has no slot of that shape yet. It is here for its messages and its toggle.
}
