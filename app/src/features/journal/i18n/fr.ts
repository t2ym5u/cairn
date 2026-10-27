/**
 * Messages de « journal », en français.
 *
 * Ils vivent ici et non dans le catalogue global : la fonctionnalité porte ses
 * chaînes comme elle porte son domaine et ses adaptateurs. La supprimer les
 * emporte ; aucun fichier du noyau n'en garde trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'journal.ceQueCairnAEcrit':
    "Ce que Cairn a écrit dans le coffre au-delà de la note que tu éditais : renommages, fusions de tags, créations en lot. Git rend ces opérations réversibles, mais ne dit pas laquelle a produit un diff — c'est à quoi sert cette liste. Elle vit hors du coffre et n'est pas versionnée.",
  'journal.journalDesOperations': 'Journal des opérations',
  'journal.ouvrirLeFichierDansLe': 'Ouvrir le fichier dans le Finder',
  'journal.recharger': 'Recharger',
  'journal.revelerLeFichier': 'Révéler le fichier',
  'journal.rienEncoreAucuneOperationDe':
    "Rien encore. Aucune opération de ce genre n'a été faite.",
  'journal.label': 'Journal des opérations',
  'journal.description':
    'Consigne ce que Cairn écrit au-delà de la note éditée : renommages, fusions de tags, créations en lot.',
  'journal.annulerDerniere': 'Annuler la dernière',
  'journal.refus.rien': 'Rien à annuler.',
  'journal.refus.irreversible':
    'Cette opération ne s’annule pas depuis l’application. Git reste le filet.',
  'journal.refus.perime':
    'Le coffre a changé depuis : annuler détruirait du travail plus récent.',
}

export default fr
