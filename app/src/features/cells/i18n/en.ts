/**
 * Messages for « cells », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'cells.running': 'Running…',
  'cells.run': 'Run',
  'cells.label': 'Code cells',
  'cells.description':
    'Runs ```ts run and ```js run blocks through Deno, permissions denied by default, and writes the output back into the note.',
  'cells.availableVariables': 'Values available in `vars`',
  'cells.computedVariables':
    'Computed by an earlier cell of this note, and forgotten when it closes',
}

export default en
