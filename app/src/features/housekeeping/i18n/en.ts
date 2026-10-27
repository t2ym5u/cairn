/**
 * Messages for « housekeeping », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'housekeeping.label': 'Vault housekeeping',
  'housekeeping.description':
    'Puts away what has been settled for a long time, and lists attachments no note refers to.',
  'housekeeping.titre': 'Vault housekeeping',
  'housekeeping.intro':
    'Proposals, never actions taken on their own. Archiving moves files and deleting removes them: the two operations it would be worst to get wrong silently.',
  'housekeeping.aArchiver': 'To put away',
  'housekeeping.aArchiverAide':
    'Settled projects and actions, untouched for {jours} days. Archiving moves the note under `archive/` — Obsidian still sees it, Git still tracks it.',
  'housekeeping.rienAArchiver':
    'Nothing to put away: everything settled is still recent.',
  'housekeeping.keepAll': 'select all',
  'housekeeping.archiver': 'Archive {n} note | Archive {n} notes',
  'housekeeping.leftBehind':
    '{n} live action is attached to what is leaving. | {n} live actions are attached to what is leaving.',
  'housekeeping.orphans': 'Orphan attachments',
  'housekeeping.orphansHelp':
    'No note refers to them any more. Nothing is deleted on its own: a file may be referenced from outside the vault, or kept on purpose — and an attachment deleted by mistake cannot be recovered from the note that no longer mentions it.',
  'housekeeping.rienDOrphelin': 'No orphan attachment.',
  'housekeeping.supprimer': 'Delete {n} file | Delete {n} files',
}

export default en
