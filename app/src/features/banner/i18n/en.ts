/**
 * Messages for « banner », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'banner.label': 'Note banner',
  'banner.description':
    'One line per note, saying what it waits on, what it blocks and what it lacks — and silent when there is nothing to say.',
  'banner.waitingSince': 'waiting on {qui} for {n} day | waiting on {qui} for {n} days',
  'banner.waitingNobody':
    'waiting, on nobody named, for {n} day | waiting, on nobody named, for {n} days',
  'banner.overdue': '{n} day overdue | {n} days overdue',
  'banner.noDueDate': 'no due date',
  'banner.stuck': 'open for {n} days',
  'banner.noProject': 'attached to no project',
  'banner.progress':
    '{faites} action done out of {total} | {faites} actions done out of {total}',
  'banner.projectWaiting':
    '{n} action waiting on someone | {n} actions waiting on someone',
  'banner.noAction': 'no action: an intention, not yet a project',
  'banner.dormant': 'no activity for {n} days',
  'banner.notTranscribed': 'recording not transcribed yet',
  'banner.actionsBorn': '{n} action came out of it | {n} actions came out of it',
  'banner.noActionBorn': 'nothing came out of it',
  'banner.fromMeeting': 'came out of a meeting',
  'banner.noConsequences': 'consequences not written',
  'banner.unsortedCapture': 'capture to sort',
  'banner.orphanNote': 'attached to no project',
}

export default en
