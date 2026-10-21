import type { Fonctionnalite } from '../types'
import fr from './i18n/fr'
import en from './i18n/en'

export const hub: Fonctionnalite = {
  id: 'hub',
  label: 'Blocs de requête',
  description:
    'Exécute les blocs ```hub d’une note : tables, listes, compteurs et barres ' +
    'calculés sur le coffre.',
  reglage: 'blocsHub',
  messages: { fr, en },
  // Same shape as the diagrams: a fenced-block renderer.
}
