/**
 * Messages for « hub », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'hub.noResult': 'Aucun résultat.',
  'hub.notSet': 'non renseigné',
  'hub.label': 'Blocs de requête',
  'hub.description':
    'Exécute les blocs ```hub d’une note : tables, listes, compteurs et barres calculés sur le coffre.',
  'hub.noValue': 'sans valeur',
}

export default fr
