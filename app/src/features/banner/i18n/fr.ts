/**
 * Messages for « banner », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'banner.label': 'Bandeau de note',
  'banner.description':
    'Une ligne par note, qui dit ce qu’elle attend, ce qu’elle bloque et ce qui lui manque — et qui se tait quand il n’y a rien à dire.',
  'banner.waitingSince':
    'en attente de {qui} depuis {n} jour | en attente de {qui} depuis {n} jours',
  'banner.waitingNobody':
    'en attente, sans destinataire, depuis {n} jour | en attente, sans destinataire, depuis {n} jours',
  'banner.overdue': 'en retard d’{n} jour | en retard de {n} jours',
  'banner.noDueDate': 'sans échéance',
  'banner.stuck': 'ouverte depuis {n} jours',
  'banner.noProject': 'rattachée à aucun projet',
  'banner.progress':
    '{faites} action faite sur {total} | {faites} actions faites sur {total}',
  'banner.projectWaiting':
    '{n} action attend quelqu’un | {n} actions attendent quelqu’un',
  'banner.noAction': 'aucune action : une intention, pas encore un projet',
  'banner.dormant': 'sans activité depuis {n} jours',
  'banner.notTranscribed': 'enregistrement pas encore transcrit',
  'banner.actionsBorn': '{n} action en est née | {n} actions en sont nées',
  'banner.noActionBorn': 'aucune action n’en est née',
  'banner.fromMeeting': 'issue d’une réunion',
  'banner.noConsequences': 'conséquences non écrites',
  'banner.unsortedCapture': 'capture à trier',
  'banner.orphanNote': 'rattachée à aucun projet',
}

export default fr
