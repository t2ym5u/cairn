/**
 * Messages de « hub », en français.
 *
 * Ils vivent ici et non dans le catalogue global : la fonctionnalité porte ses
 * chaînes comme elle porte son domaine et ses adaptateurs. La supprimer les
 * emporte ; aucun fichier du noyau n'en garde trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'hub.aucunResultat': 'Aucun résultat.',
  'hub.nonRenseigne': 'non renseigné',
  'hub.label': 'Blocs de requête',
  'hub.description':
    'Exécute les blocs ```hub d’une note : tables, listes, compteurs et barres calculés sur le coffre.',
  'hub.sansValeur': 'sans valeur',
}

export default fr
