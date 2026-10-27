/**
 * Messages de « quick-capture », en français.
 *
 * Ils vivent ici et non dans le catalogue global : la fonctionnalité porte ses
 * chaînes comme elle porte son domaine et ses adaptateurs. La supprimer les
 * emporte ; aucun fichier du noyau n'en garde trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'quickCapture.capturer': 'Capturer',
  'quickCapture.jeterUneNoteEntreePour':
    'Jeter une note… (Entrée pour capturer, Maj+Entrée pour une nouvelle ligne)',
  'quickCapture.label': 'Capture rapide',
  'quickCapture.description':
    'Une seconde fenêtre appelée par un raccourci global, pour noter sans quitter ce qu’on fait.',
}

export default fr
