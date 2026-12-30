import type { Feature } from '../api'
import Journal from './ui/Journal.vue'
import fr from './i18n/fr'
import en from './i18n/en'

export const journal: Feature = {
  id: 'journal',
  label: 'journal.label',
  description: 'journal.description',
  permissions: ['fs:allow-write-text-file', 'opener:allow-reveal-item-in-dir'],
  // Contributed to the settings panel: one reads it after the fact.
  commands: [
    {
      id: 'journal:undo',
      label: 'journal.command.undo',
      run: async (c) => {
        const refused = await c.undo()
        if (refused) c.notify(`journal.refusal.${refused}`)
      },
    },
  ],
  settings: [
    {
      kind: 'custom',
      component: Journal,
      props: (c) => ({ journal: c.journal, onCancel: c.events.onCancel }),
    },
  ],
  messages: { fr, en },
}
