/**
 * Messages for « review », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'review.label': 'Review',
  'review.description':
    'The moment where scatter gets looked at. A dashboard shows; a review asks, and ends.',
  'review.titre': 'Review',
  'review.intro':
    'Every figure on the dashboard becomes a question, and every question is settled here. A few minutes, and it is done.',
  'review.avancement': 'Step {n} of {total}',
  'review.resteARegler': '{n} to settle | {n} to settle',
  'review.rienARegler': 'Nothing to settle.',
  'review.rienARglerAide':
    'No capture waiting, no loose note, no action without a date, no sleeping project.',
  'review.terminer': 'Finish the review',
  'review.next': 'Next',
  'review.precedente': 'Previous',
  'review.last': 'last review on {date}',
  'review.etape.inbox': 'Captures to sort',
  'review.etape.orphans': 'Notes attached to nothing',
  'review.etape.sansEcheance': 'Actions with no date',
  'review.etape.attente': 'Waiting on someone',
  'review.etape.dormants': 'Sleeping projects',
  'review.etape.tropDeProjets': 'Too many open projects',
  'review.aide.inbox':
    'A capture is an idea caught on the fly. It becomes an action, or a note attached to a project — but it does not stay here.',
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
  'review.enAction': '→ action',
  'review.garderEnNote': 'keep as a note',
  'review.rattacherA': 'attach to…',
  'review.aujourdhui': 'today',
  'review.cetteSemaine': 'in 7 days',
  'review.abandonner': 'drop it',
  'review.resume': 'I am taking it back',
  'review.regle': 'it is settled',
  'review.mettreEnPause': 'pause',
  'review.clore': 'close',
  'review.jeMyRemets': 'back on it',
  'review.due': 'Review due',
  'review.dueDepuis': 'Last review {n} day ago | Last review {n} days ago',
  'review.jamais': 'No review done yet',
  'review.limite.titre': 'One project too many',
  'review.limite.explication':
    'You already have {actifs} active projects, and you set yourself a limit of {limite}.',
  'review.limite.pourquoi':
    'Choosing now which one stops costs a few seconds. Finding out in a year that twelve are half-done costs the year.',
  'review.limite.tousDomaines':
    'The limit counts every area: some of these projects are not in the one you are looking at.',
  'review.limite.quelLiberer': 'Which one to pause?',
  'review.limite.renoncer': 'Actually, no',
  'review.limite.reglage': 'Active projects at most',
  'review.limite.reglageAide':
    'Beyond that, opening a project requires pausing one. The number is adjustable; its existence is not.',
  'review.limite.cadence': 'Review every',
  'review.limite.jours': 'days',
}

export default en
