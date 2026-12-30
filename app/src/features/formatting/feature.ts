import type { Feature } from '../api'
import { formatMarkdown } from './domain/format'
import RulesSettings from './ui/RulesSettings.vue'
import en from './i18n/en'
import fr from './i18n/fr'

export const formatting: Feature = {
  id: 'formatting',
  label: 'formatting.label',
  description: 'formatting.description',
  reglage: 'formatageAuto',
  commands: [
    {
      id: 'formatting:formatNote',
      label: 'formatting.command.formatNote',
      when: (c) => c.note !== undefined,
      run: (c) =>
        c.rewrite(c.note!, formatMarkdown(c.note!.content, c.settings.formatRules)),
    },
  ],
  settings: [
    {
      kind: 'custom',
      component: RulesSettings,
      props: (c) => ({ settings: c.settings }),
    },
    {
      kind: 'toggle',
      key: 'lintNotes',
      label: 'formatting.lintNotes',
      hint: 'formatting.lintNotesHint',
    },
  ],
  messages: { fr, en },
  // Contributed to the save path and to the note view, not as a section of
  // its own: a diagnostic belongs next to the note it concerns.
}
