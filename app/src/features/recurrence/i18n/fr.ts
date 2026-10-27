/**
 * Messages for « recurrence », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'recurrence.label': 'Récurrence',
  'recurrence.description':
    'Une action ou une réunion réglée repart à sa date suivante, au lieu d’être recréée à la main.',
  'recurrence.quotidien': 'tous les jours',
  'recurrence.hebdomadaire': 'toutes les semaines',
  'recurrence.bimensuel': 'toutes les deux semaines',
  'recurrence.mensuel': 'tous les mois',
  'recurrence.trimestriel': 'tous les trimestres',
  'recurrence.annuel': 'tous les ans',
}

export default fr
