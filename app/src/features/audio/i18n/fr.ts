/**
 * Messages de « audio », en français.
 *
 * Ils vivent ici et non dans le catalogue global : la fonctionnalité porte ses
 * chaînes comme elle porte son domaine et ses adaptateurs. La supprimer les
 * emporte ; aucun fichier du noyau n'en garde trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'audio.aucuneEntreeAudioDetectee': 'Aucune entrée audio détectée.',
  'audio.demarrerLEnregistrement': 'Démarrer l\'enregistrement',
  'audio.niveauDEntree': 'niveau d\'entrée',
  'audio.selectionneLeMicroEtPour': 'Sélectionne le micro et, pour capter une visio, le périphérique qui porte le son système (BlackHole).',
  'audio.sonSysteme': 'son système',
}

export default fr
