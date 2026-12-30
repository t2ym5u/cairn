import { type Feature, isMeeting, LANGUAGES } from '../api'
import fr from './i18n/fr'
import en from './i18n/en'
import Transcription from './ui/Transcription.vue'

export const transcription: Feature = {
  id: 'transcription',
  label: 'transcription.label',
  description: 'transcription.description',
  reglage: 'transcription',
  permissions: ['shell:allow-execute', 'fs:allow-write-file'],
  settings: [
    {
      kind: 'choice',
      key: 'langueTranscription',
      label: 'settings.language',
      options: LANGUAGES.map((l) => ({ value: l, label: `settings.language.${l}` })),
    },
    {
      kind: 'text',
      key: 'modeleWhisper',
      label: 'settings.whisperModel',
      placeholder: 'settings.whisperPathSample',
      hint: 'settings.whisperDefault',
      hintHtml: true,
      wide: true,
    },
    {
      kind: 'toggle',
      key: 'diarisation',
      label: 'settings.identifySpeakers',
      hint: 'settings.diarisationExplication',
      hintHtml: true,
    },
    {
      kind: 'text',
      key: 'modeleSegmentation',
      label: 'settings.segmentationModel',
      placeholder: 'settings.segmentationPathSample',
      wide: true,
      when: (r) => r.diarisation,
    },
    {
      kind: 'text',
      key: 'modeleEmpreinte',
      label: 'settings.embeddingModel',
      placeholder: 'settings.embeddingPathSample',
      wide: true,
      when: (r) => r.diarisation,
    },
  ],
  note: {
    component: Transcription,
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
