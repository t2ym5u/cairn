import { type Feature, isMeeting } from '../api'
import fr from './i18n/fr'
import en from './i18n/en'
import Extraction from './ui/Extraction.vue'

export const extraction: Feature = {
  id: 'extraction',
  label: 'extraction.label',
  description: 'extraction.description',
  reglage: 'extraction',
  permissions: ['http:default', 'shell:allow-execute'],
  settings: [
    {
      kind: 'choice',
      key: 'moteurExtraction',
      label: 'settings.defaultEngine',
      // Product names, not words: they are not translated.
      options: [
        { value: 'ollama', text: 'Ollama (local)' },
        { value: 'claude', text: 'Claude (API)' },
      ],
    },
    { kind: 'text', key: 'ollamaModel', label: 'settings.ollamaModel' },
    { kind: 'note', text: 'settings.claudeApiKey', html: true },
  ],
  note: {
    component: Extraction,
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
