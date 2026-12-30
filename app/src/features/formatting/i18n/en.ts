/**
 * Messages for « formatting », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../api'

const en: Messages = {
  'formatting.label': 'Note formatting',
  'formatting.description':
    'Normalises a note’s Markdown on save, and reports what only the note’s author can fix.',
  'formatting.formatOnSave': 'Format on save',
  'formatting.formatOnSaveHint':
    'The rules are conservative, they converge — a second pass changes nothing — and your vault is under Git. Nothing inside a code fence or the frontmatter is touched.',
  'formatting.puces': 'Unify list bullets on `-`',
  'formatting.espacesFinaux': 'Strip trailing whitespace',
  'formatting.lignesVides': 'Collapse consecutive blank lines',
  'formatting.titres': 'Put blank lines around headings',
  'formatting.finDeFichier': 'A single newline at the end of a note',
  'formatting.lintNotes': 'Report problems',
  'formatting.lintNotesHint':
    'Dead links, duplicate headings, skipped levels, empty checkboxes. Nothing is fixed: a dead link may well mean “that note is still to be written”.',
  'formatting.problems': '{n} problem | {n} problems',
  'formatting.line': 'line {n}',
  'formatting.goTo': 'Go to this spot in the note',
  'formatting.hide': 'Hide',
  'formatting.lint.deadLink': 'Link to a note that does not exist: {target}',
  'formatting.lint.emptyLink': 'Link with no target',
  'formatting.lint.duplicateHeading': 'Heading already used on line {line}: « {titre} »',
  'formatting.lint.skippedLevel': 'Heading level skipped, from {de} to {a}',
  'formatting.lint.emptyTask': 'Checkbox with no text',
  'formatting.command.formatNote': 'Format the open note',
}

export default en
