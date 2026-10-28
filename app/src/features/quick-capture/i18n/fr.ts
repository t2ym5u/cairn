/**
 * Messages for « quick-capture », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'quickCapture.capture': 'Capturer',
  'quickCapture.filed': 'Rangé dans {folder}/ et marqué « capture »',
  'quickCapture.placeholder':
    'Jeter une note… (Entrée pour capturer, Maj+Entrée pour une nouvelle ligne)',
  'quickCapture.label': 'Capture rapide',
  'quickCapture.description':
    'Une seconde fenêtre appelée par un raccourci global, pour noter sans quitter ce qu’on fait.',
}

export default fr
