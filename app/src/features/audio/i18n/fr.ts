/**
 * Messages for « audio », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'audio.aucuneEntreeAudioDetectee': 'Aucune entrée audio détectée.',
  'audio.demarrerLEnregistrement': "Démarrer l'enregistrement",
  'audio.niveauDEntree': "niveau d'entrée",
  'audio.selectionneLeMicroEtPour':
    'Sélectionne le micro et, pour capter une visio, le périphérique qui porte le son système (BlackHole).',
  'audio.sonSysteme': 'son système',
  'audio.label': 'Enregistrement audio',
  'audio.description':
    'Capture le micro et le son système (via BlackHole) et dépose le fichier dans le coffre, rattaché à une réunion créée pour le porter.',
}

export default fr
