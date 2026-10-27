/**
 * Messages for « calendar », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'calendar.label': 'Calendriers',
  'calendar.description':
    'Fond des abonnements iCal Google ou Outlook dans l’agenda, en lecture seule. Aucun compte ni autorisation à demander.',
}

export default fr
