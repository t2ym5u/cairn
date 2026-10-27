/**
 * Messages de « cells », en anglais.
 *
 * Ils vivent ici et non dans le catalogue global : la fonctionnalité porte ses
 * chaînes comme elle porte son domaine et ses adaptateurs.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'cells.execution': 'Running…',
  'cells.executer': 'Run',
  'cells.label': 'Code cells',
  'cells.description':
    'Runs ```ts run and ```js run blocks through Deno, permissions denied by default, and writes the output back into the note.',
  'cells.variablesDisponibles': 'Values available in `vars`',
}

export default en
