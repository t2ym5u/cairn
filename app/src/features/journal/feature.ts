import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'

export const journal: Fonctionnalite = {
  id: 'journal',
  label: 'journal.label',
  description: 'journal.description',
  permissions: ['fs:allow-write-text-file', 'opener:allow-reveal-item-in-dir'],
  // Contributed to the settings panel: one reads it after the fact.
  messages: { fr, en },
}
