/**
 * Messages de « calendar », en français.
 *
 * Ils vivent ici et non dans le catalogue global : la fonctionnalité porte ses
 * chaînes comme elle porte son domaine et ses adaptateurs.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'calendar.label': 'Calendriers',
  'calendar.description':
    'Fond des abonnements iCal Google ou Outlook dans l’agenda, en lecture seule. Aucun compte ni autorisation à demander.',
}

export default fr
