/**
 * Messages for « journal », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../api'

const fr: Messages = {
  'journal.subtitle':
    "Ce que Cairn a écrit dans le coffre au-delà de la note que tu éditais : renommages, fusions de tags, créations en lot. Git rend ces opérations réversibles, mais ne dit pas laquelle a produit un diff — c'est à quoi sert cette liste. Elle vit hors du coffre et n'est pas versionnée.",
  'journal.title': 'Journal des opérations',
  'journal.openInFinder': 'Ouvrir le fichier dans le Finder',
  'journal.reload': 'Recharger',
  'journal.revealFile': 'Révéler le fichier',
  'journal.empty': "Rien encore. Aucune opération de ce genre n'a été faite.",
  'journal.label': 'Journal des opérations',
  'journal.description':
    'Consigne ce que Cairn écrit au-delà de la note éditée : renommages, fusions de tags, créations en lot.',
  'journal.undoLast': 'Annuler la dernière',
  'journal.refusal.nothing': 'Rien à annuler.',
  'journal.refusal.irreversible':
    'Cette opération ne s’annule pas depuis l’application. Git reste le filet.',
  'journal.refusal.stale':
    'Le coffre a changé depuis : annuler détruirait du travail plus récent.',
  'journal.command.undo': 'Annuler la dernière opération',
}

export default fr
