/**
 * Messages de « journal », en anglais. Une clé absente retombe sur `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'journal.ceQueCairnAEcrit':
    'What Cairn wrote into the vault beyond the note you were editing: renames, tag merges, bulk creations. Git makes these reversible, but does not say which one produced a diff — that is what this list is for. It lives outside the vault and is not versioned.',
  'journal.journalDesOperations': 'Operation log',
  'journal.ouvrirLeFichierDansLe': 'Open the file in Finder',
  'journal.recharger': 'Reload',
  'journal.revelerLeFichier': 'Reveal the file',
  'journal.rienEncoreAucuneOperationDe':
    'Nothing yet. No operation of this kind has been performed.',
  'journal.label': 'Operation log',
  'journal.description':
    'Records what Cairn writes beyond the note being edited: renames, tag merges, bulk creations.',
  'journal.annulerDerniere': 'Undo the last one',
  'journal.refus.rien': 'Nothing to undo.',
  'journal.refus.irreversible':
    'This operation cannot be undone from the application. Git remains the net.',
  'journal.refus.perime':
    'The vault has changed since: undoing would destroy more recent work.',
}

export default en
