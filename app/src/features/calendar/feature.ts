import type { Fonctionnalite } from '../types'

export const calendar: Fonctionnalite = {
  id: 'calendar',
  label: 'Calendriers',
  description:
    'Fond des abonnements iCal Google ou Outlook dans l’agenda, en lecture ' +
    'seule. Aucun compte ni autorisation à demander.',
  permissions: ['http:default'],
  // Contributed to the agenda view, which merges feeds with the vault's own
  // deadlines: a note section would be the wrong place entirely.
}
