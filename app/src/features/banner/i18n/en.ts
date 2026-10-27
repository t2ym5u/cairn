/**
 * Messages for « banner », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'banner.label': 'Note banner',
  'banner.description':
    'One line per note, saying what it waits on, what it blocks and what it lacks — and silent when there is nothing to say.',
  'banner.attendDepuis': 'waiting on {qui} for {n} day | waiting on {qui} for {n} days',
  'banner.attendSansQui':
    'waiting, on nobody named, for {n} day | waiting, on nobody named, for {n} days',
  'banner.enRetard': '{n} day overdue | {n} days overdue',
  'banner.sansEcheance': 'no due date',
  'banner.ensablee': 'open for {n} days',
  'banner.noProject': 'attached to no project',
  'banner.avancement':
    '{faites} action done out of {total} | {faites} actions done out of {total}',
  'banner.projetEnAttente':
    '{n} action waiting on someone | {n} actions waiting on someone',
  'banner.aucuneAction': 'no action: an intention, not yet a project',
  'banner.dort': 'no activity for {n} days',
  'banner.pasTranscrite': 'recording not transcribed yet',
  'banner.actionsNees': '{n} action came out of it | {n} actions came out of it',
  'banner.aucuneActionNee': 'nothing came out of it',
  'banner.issueDe': 'came out of a meeting',
  'banner.sansConsequences': 'consequences not written',
  'banner.captureNonTriee': 'capture to sort',
  'banner.noteOrpheline': 'attached to no project',
}

export default en
