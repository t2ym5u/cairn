/**
 * Messages for « recurrence », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'recurrence.label': 'Recurrence',
  'recurrence.description':
    'A settled action or meeting moves to its next date instead of being recreated by hand.',
  'recurrence.quotidien': 'every day',
  'recurrence.hebdomadaire': 'every week',
  'recurrence.bimensuel': 'every two weeks',
  'recurrence.mensuel': 'every month',
  'recurrence.trimestriel': 'every quarter',
  'recurrence.annuel': 'every year',
}

export default en
