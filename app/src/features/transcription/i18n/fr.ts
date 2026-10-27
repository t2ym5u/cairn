/**
 * Messages de « transcription », en français.
 *
 * Ils vivent ici et non dans le catalogue global : la fonctionnalité porte ses
 * chaînes comme elle porte son domaine et ses adaptateurs. La supprimer les
 * emporte ; aucun fichier du noyau n'en garde trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'transcription.allemand': 'allemand',
  'transcription.anglais': 'anglais',
  'transcription.attribuerChaquePassageAUn': 'Attribuer chaque passage à un intervenant',
  'transcription.espagnol': 'espagnol',
  'transcription.francais': 'français',
  'transcription.identificationDesIntervenants': 'Identification des intervenants…',
  'transcription.intervenants': 'intervenants',
  'transcription.ouvrirLEnregistrementDansL':
    "Ouvrir l'enregistrement dans l'application par défaut",
  'transcription.transcrire': 'Transcrire',
  'transcription.retranscrire': 'Retranscrire',
  'transcription.voixDistinguees':
    '{n} intervenant distingué. Les noms sont génériques : remplace-les dans la note, et ajoute les participants dans les propriétés de la réunion. | {n} intervenants distingués. Les noms sont génériques : remplace-les dans la note, et ajoute les participants dans les propriétés de la réunion.',
  'transcription.aucuneParoleDetectee': "Aucune parole détectée dans l'enregistrement.",
  'transcription.diarisationEchouee':
    'Transcription réussie, diarisation échouée : {erreur}',
  'transcription.label': 'Transcription',
  'transcription.description':
    'Transcrit l’enregistrement d’une réunion par whisper.cpp, en local. Peut aussi identifier les intervenants.',
}

export default fr
