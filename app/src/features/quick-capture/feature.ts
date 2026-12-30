import type { Feature } from '../api'
import fr from './i18n/fr'
import en from './i18n/en'

export const quickCapture: Feature = {
  id: 'quick-capture',
  label: 'quickCapture.label',
  description: 'quickCapture.description',
  reglage: 'captureRapide',
  permissions: [
    'global-shortcut:allow-register',
    'core:window:allow-show',
    'core:window:allow-hide',
  ],
  settings: [
    {
      kind: 'text',
      key: 'raccourciCapture',
      label: 'settings.shortcut',
      hint: 'settings.shortcutHint',
      hintHtml: true,
      when: (r) => r.captureRapide,
    },
  ],
  // A global shortcut and a second window: held by the window, not a note.
  window: {
    keys: ['raccourciCapture'],
    apply: ({ platform, settings, enabled }) =>
      enabled
        ? platform.capture.activate(settings.raccourciCapture)
        : platform.capture.desactiver(),
  },
  messages: { fr, en },
}
