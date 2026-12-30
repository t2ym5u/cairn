/**
 * Messages for « journal », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../api'

const en: Messages = {
  'journal.subtitle':
    'What Cairn wrote into the vault beyond the note you were editing: renames, tag merges, bulk creations. Git makes these reversible, but does not say which one produced a diff — that is what this list is for. It lives outside the vault and is not versioned.',
  'journal.title': 'Operation log',
  'journal.openInFinder': 'Open the file in Finder',
  'journal.reload': 'Reload',
  'journal.revealFile': 'Reveal the file',
  'journal.empty': 'Nothing yet. No operation of this kind has been performed.',
  'journal.label': 'Operation log',
  'journal.description':
    'Records what Cairn writes beyond the note being edited: renames, tag merges, bulk creations.',
  'journal.undoLast': 'Undo the last one',
  'journal.refusal.nothing': 'Nothing to undo.',
  'journal.refusal.irreversible':
    'This operation cannot be undone from the application. Git remains the net.',
  'journal.refusal.stale':
    'The vault has changed since: undoing would destroy more recent work.',
  'journal.command.undo': 'Undo the last operation',
}

export default en
