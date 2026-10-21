import type { Fonctionnalite } from '../types'

export const journal: Fonctionnalite = {
  id: 'journal',
  label: 'Journal des opérations',
  description:
    'Consigne ce que Cairn écrit au-delà de la note éditée : renommages, ' +
    'fusions de tags, créations en lot.',
  permissions: ['fs:allow-write-text-file', 'opener:allow-reveal-item-in-dir'],
  // Contributed to the settings panel: one reads it after the fact.
}
