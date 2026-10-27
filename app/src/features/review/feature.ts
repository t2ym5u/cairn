import type { Fonctionnalite } from '../types'
import en from './i18n/en'
import fr from './i18n/fr'

export const review: Fonctionnalite = {
  id: 'review',
  label: 'review.label',
  description: 'review.description',
  messages: { fr, en },
  // No toggle: the review is the product's bet, not an option. Its cadence is
  // adjustable; its existence is not.
}
