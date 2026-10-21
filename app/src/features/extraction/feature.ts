import { isMeeting } from '../../domain/types'
import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'
import Extraction from './ui/Extraction.vue'

export const extraction: Fonctionnalite = {
  id: 'extraction',
  label: 'Extraction',
  description:
    'Tire les actions et les décisions d’une transcription, par Ollama en ' +
    'local ou par l’API Claude, et les crée après relecture.',
  reglage: 'extraction',
  permissions: ['http:default', 'shell:allow-execute'],
  note: {
    composant: Extraction,
    // There is nothing to extract from before there is a transcription.
    visible: (c) =>
      c.mode === 'apercu' && isMeeting(c.entity) && !!c.entity.audio && !!c.transcription,
    props: (c) => ({
      extractor: c.platform.extractor,
      transcription: c.transcription,
      meeting: c.entity,
      entities: c.entities,
    }),
  },
  messages: { fr, en },
}
