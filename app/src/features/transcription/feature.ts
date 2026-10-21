import { isMeeting } from '../../domain/types'
import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'
import Transcription from './ui/Transcription.vue'

export const transcription: Fonctionnalite = {
  id: 'transcription',
  label: 'Transcription',
  description:
    'Transcrit l’enregistrement d’une réunion par whisper.cpp, en local. ' +
    'Peut aussi identifier les intervenants.',
  reglage: 'transcription',
  permissions: ['shell:allow-execute', 'fs:allow-write-file'],
  note: {
    composant: Transcription,
    // Only a meeting that actually carries audio, and only in preview: the
    // section is a control panel, not something one edits.
    visible: (c) => c.mode === 'apercu' && isMeeting(c.entity) && !!c.entity.audio,
    props: (c) => ({
      meeting: c.entity,
      transcriber: c.platform.transcriber,
      diarizer: c.platform.diarizer,
      shell: c.platform.shell,
    }),
  },
  messages: { fr, en },
}
