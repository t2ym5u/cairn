/**
 * Messages de « calendar », en anglais.
 *
 * Ils vivent ici et non dans le catalogue global : la fonctionnalité porte ses
 * chaînes comme elle porte son domaine et ses adaptateurs.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'calendar.label': 'Calendars',
  'calendar.description':
    'Merges Google or Outlook iCal subscriptions into the agenda, read-only. No account and no permission to request.',
}

export default en
