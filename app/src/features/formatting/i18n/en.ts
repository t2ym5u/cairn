/**
 * Messages for « formatting », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'formatting.label': 'Note formatting',
  'formatting.description':
    'Normalises a note’s Markdown on save, and reports what only the note’s author can fix.',
  'formatting.formatageAuto': 'Format on save',
  'formatting.formatageAutoAide':
    'The rules are conservative, they converge — a second pass changes nothing — and your vault is under Git. Nothing inside a code fence or the frontmatter is touched.',
  'formatting.puces': 'Unify list bullets on `-`',
  'formatting.espacesFinaux': 'Strip trailing whitespace',
  'formatting.lignesVides': 'Collapse consecutive blank lines',
  'formatting.titres': 'Put blank lines around headings',
  'formatting.finDeFichier': 'A single newline at the end of a note',
  'formatting.lintNotes': 'Report problems',
  'formatting.lintNotesAide':
    'Dead links, duplicate headings, skipped levels, empty checkboxes. Nothing is fixed: a dead link may well mean “that note is still to be written”.',
  'formatting.problemes': '{n} problem | {n} problems',
  'formatting.ligne': 'line {n}',
  'formatting.masquer': 'Hide',
  'formatting.lint.lienMort': 'Link to a note that does not exist: {cible}',
  'formatting.lint.lienVide': 'Link with no target',
  'formatting.lint.titreEnDouble': 'Heading already used on line {ligne}: « {titre} »',
  'formatting.lint.niveauSaute': 'Heading level skipped, from {de} to {a}',
  'formatting.lint.tacheVide': 'Checkbox with no text',
}

export default en
