/**
 * Messages for « cells », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'cells.running': 'Exécution…',
  'cells.run': 'Exécuter',
  'cells.label': 'Cellules de code',
  'cells.description':
    'Exécute les blocs ```ts run et ```js run par Deno, permissions refusées par défaut, et réécrit la sortie dans la note.',
  'cells.availableVariables': 'Valeurs disponibles dans `vars`',
  'cells.computedVariables':
    'Calculées par une cellule précédente de cette note, et oubliées à sa fermeture',
}

export default fr
