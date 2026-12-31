/**
 * Messages for « housekeeping », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../api'

const en: Messages = {
  'housekeeping.label': 'Vault housekeeping',
  'housekeeping.description':
    'Puts away what has been settled for a long time, and lists attachments no note refers to.',
  'housekeeping.title': 'Vault housekeeping',
  'housekeeping.intro':
    'Proposals, never actions taken on their own. Archiving moves files and deleting removes them: the two operations it would be worst to get wrong silently.',
  'housekeeping.toArchive': 'To put away',
  'housekeeping.toArchiveHint':
    'Settled topics and actions, untouched for {jours} days. Archiving moves the note under `archive/` — Obsidian still sees it, Git still tracks it.',
  'housekeeping.nothingToArchive':
    'Nothing to put away: everything settled is still recent.',
  'housekeeping.keepAll': 'select all',
  'housekeeping.archive': 'Archive {n} note | Archive {n} notes',
  'housekeeping.leftBehind':
    '{n} live action is attached to what is leaving. | {n} live actions are attached to what is leaving.',
  'housekeeping.orphans': 'Orphan attachments',
  'housekeeping.orphansHelp':
    'No note refers to them any more. Nothing is deleted on its own: a file may be referenced from outside the vault, or kept on purpose — and an attachment deleted by mistake cannot be recovered from the note that no longer mentions it.',
  'housekeeping.noOrphan': 'No orphan attachment.',
  'housekeeping.delete': 'Delete {n} file | Delete {n} files',
  'housekeeping.deadLinks': 'Dead links',
  'housekeeping.deadLinksHelp':
    'Links that lead to no note, grouped by target. A note renamed outside Cairn, or deleted, leaves them behind; links in code, to an attachment or in a template are not counted.',
  'housekeeping.noDeadLink': 'No dead link.',
  'housekeeping.deadLinkCount':
    '{n} dead link to {cibles} target | {n} dead links to {cibles} targets',
  'housekeeping.citedBy': 'cited by {n} note | cited by {n} notes',
}

export default en
