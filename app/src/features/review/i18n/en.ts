/**
 * Messages for « review », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../api'

const en: Messages = {
  'review.label': 'Review',
  'review.description':
    'The moment where scatter gets looked at. A dashboard shows; a review asks, and ends.',
  'review.title': 'Review',
  'review.intro':
    'Every figure on the dashboard becomes a question, and every question is settled here. A few minutes, and it is done.',
  'review.progress': 'Step {n} of {total}',
  'review.leftToSettle': '{n} to settle | {n} to settle',
  'review.nothingToSettle': 'Nothing to settle.',
  'review.nothingToSettleHint':
    'No capture waiting, no loose note, no action without a date, no sleeping topic.',
  'review.finish': 'Finish the review',
  'review.next': 'Next',
  'review.previous': 'Previous',
  'review.last': 'last review on {date}',
  'review.etape.inbox': 'Captures to sort',
  'review.etape.orphans': 'Notes attached to nothing',
  'review.etape.sansEcheance': 'Actions with no date',
  'review.etape.attente': 'Waiting on someone',
  'review.etape.dormants': 'Sleeping topics',
  'review.etape.tropDeProjets': 'Too many open topics',
  'review.etape.reunionsSansSuite': 'Meetings with no follow-up',
  'review.aide.reunionsSansSuite':
    'Over the last two weeks, these meetings produced no action and no decision. Draw an action out of one, or note there was nothing to draw — and if it is a recurring meeting, ask whether a message would do.',
  'review.openMeeting': 'open to draw an action',
  'review.nothingToDo': 'nothing to draw',
  'review.aide.inbox':
    'A capture is an idea caught on the fly. It becomes an action, or a note attached to a topic — but it does not stay here.',
  'review.aide.orphans':
    'A note attached to nothing is the most direct measure of the catch-all. Attach it, or own it as reference.',
  'review.aide.sansEcheance':
    'An action with no date is an intention, not a commitment. Give it a day, or drop it — both beat forgetting it.',
  'review.aide.attente':
    'What depends on someone else. Chase it, or note that it is settled.',
  'review.aide.dormants':
    'Active on paper, with no activity in practice. Pause it rather than let the status lie.',
  'review.aide.tropDeProjets':
    'Beyond the limit you set yourself. The least recently touched are offered first.',
  'review.toAction': '→ action',
  'review.keepAsNote': 'keep as a note',
  'review.attachTo': 'attach to…',
  'review.today': 'today',
  'review.thisWeek': 'in 7 days',
  'review.drop': 'drop it',
  'review.takeBack': 'I am taking it back',
  'review.settled': 'it is settled',
  'review.pause': 'pause',
  'review.close': 'close',
  'review.backOnIt': 'back on it',
  'review.due': 'Review due',
  'review.dueSince': 'Last review {n} day ago | Last review {n} days ago',
  'review.never': 'No review done yet',
  'review.limit.title': 'One topic too many',
  'review.limit.explanation':
    'You already have {actifs} active topics, and you set yourself a limit of {limite}.',
  'review.limit.why':
    'Choosing now which one stops costs a few seconds. Finding out in a year that twelve are half-done costs the year.',
  'review.limit.allAreas':
    'The limit counts every area: some of these topics are not in the one you are looking at.',
  'review.limit.whichToFree': 'Which one to pause?',
  'review.limit.cancel': 'Actually, no',
  'review.limit.setting': 'Active topics at most',
  'review.limit.settingHint':
    'Beyond that, opening a topic requires pausing one. The number is adjustable; its existence is not.',
  'review.limit.cadence': 'Review every',
  'review.limit.days': 'days',
  'review.limit.anyway': 'Carry on anyway',
  'review.limit.anywayHint': 'The limit is set to warn: it reminds, it does not refuse.',
  'review.limit.warnMode': 'Set to warn — this limit reminds without refusing.',
  'review.limit.mode': 'When the limit is reached',
  'review.limit.modeBlock': 'Refuse',
  'review.limit.modeWarn': 'Warn only',
  'review.limit.modeHint':
    'Refusing is the product’s bet: a limit one can ignore will be ignored. Warning stays honest as long as this setting is visible.',
  'review.limit.workingDays': 'working days',
  'review.limit.unitHint':
    'Counted in working days, the review never falls on a Saturday or a Sunday: a cadence that is not a multiple of seven otherwise walks across the week.',
}

export default en
