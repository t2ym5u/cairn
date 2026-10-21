import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'

export const quickCapture: Fonctionnalite = {
  id: 'quick-capture',
  label: 'Capture rapide',
  description:
    'Une seconde fenêtre appelée par un raccourci global, pour noter sans ' +
    'quitter ce qu’on fait.',
  reglage: 'captureRapide',
  permissions: [
    'global-shortcut:allow-register',
    'core:window:allow-show',
    'core:window:allow-hide',
  ],
  messages: { fr, en },
  // Contributes at the window level — a global shortcut and a second window —
  // not inside a note.
}
