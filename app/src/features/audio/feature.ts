import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'

export const audio: Fonctionnalite = {
  id: 'audio',
  label: 'Enregistrement',
  description:
    'Capture le micro et le son système (via BlackHole) et dépose le fichier ' +
    'dans le coffre, rattaché à une réunion créée pour le porter.',
  reglage: 'audio',
  permissions: ['fs:allow-write-file'],
  // Contributed at the window level, not inside a note: the recorder has to
  // survive navigating away from the note one started it from.
  messages: { fr, en },
}
