import type { Fonctionnalite } from '../types'
import en from './i18n/en'
import fr from './i18n/fr'

export const exporter: Fonctionnalite = {
  id: 'export',
  label: 'export.label',
  description: 'export.description',
  permissions: ['fs:allow-write-file'],
  messages: { fr, en },
  // Reached from a note's menu and from the search results, not as a section:
  // exporting is something one does to a note, not something a note shows.
}
