import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'

export const cells: Fonctionnalite = {
  id: 'cells',
  label: 'cells.label',
  description: 'cells.description',
  reglage: 'cells',
  permissions: ['shell:allow-execute'],
  // Contributed inside the Markdown renderer, block by block.
  messages: { fr, en },
}
