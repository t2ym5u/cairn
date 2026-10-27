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
  'banner.attendDepuis':
    'en attente de {qui} depuis {n} jour | en attente de {qui} depuis {n} jours',
  'banner.attendSansQui':
    'en attente, sans destinataire, depuis {n} jour | en attente, sans destinataire, depuis {n} jours',
  'banner.enRetard': 'en retard d’{n} jour | en retard de {n} jours',
  'banner.sansEcheance': 'sans échéance',
  'banner.ensablee': 'ouverte depuis {n} jours',
  'banner.noProject': 'rattachée à aucun projet',
  'banner.avancement':
    '{faites} action faite sur {total} | {faites} actions faites sur {total}',
  'banner.projetEnAttente':
    '{n} action attend quelqu’un | {n} actions attendent quelqu’un',
  'banner.aucuneAction': 'aucune action : une intention, pas encore un projet',
  'banner.dort': 'sans activité depuis {n} jours',
  'banner.pasTranscrite': 'enregistrement pas encore transcrit',
  'banner.actionsNees': '{n} action en est née | {n} actions en sont nées',
  'banner.aucuneActionNee': 'aucune action n’en est née',
  'banner.issueDe': 'issue d’une réunion',
  'banner.sansConsequences': 'conséquences non écrites',
  'banner.captureNonTriee': 'capture à trier',
  'banner.noteOrpheline': 'rattachée à aucun projet',
}

export default fr
