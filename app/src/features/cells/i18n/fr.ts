/**
 * Messages de « cells », en français.
 *
 * Ils vivent ici et non dans le catalogue global : la fonctionnalité porte ses
 * chaînes comme elle porte son domaine et ses adaptateurs.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'cells.execution': 'Exécution…',
  'cells.executer': 'Exécuter',
  'cells.label': 'Cellules de code',
  'cells.description':
    'Exécute les blocs ```ts run et ```js run par Deno, permissions refusées par défaut, et réécrit la sortie dans la note.',
  'cells.variablesDisponibles': 'Valeurs disponibles dans `vars`',
}

export default fr
