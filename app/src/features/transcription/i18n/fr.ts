/**
 * Messages for « transcription », in French.
 *
 * They live here and not in the global catalogue: a feature carries its
 * strings the way it carries its domain and its adapters. Removing it takes
 * them with it; no core file keeps a trace.
 */
import type { Messages } from '../../../domain/i18n'

const fr: Messages = {
  'transcription.german': 'allemand',
  'transcription.english': 'anglais',
  'transcription.attributeToSpeaker': 'Attribuer chaque passage à un intervenant',
  'transcription.spanish': 'espagnol',
  'transcription.french': 'français',
  'transcription.identifyingSpeakers': 'Identification des intervenants…',
  'transcription.speakers': 'intervenants',
  'transcription.openRecording': "Ouvrir l'enregistrement dans l'application par défaut",
  'transcription.transcribe': 'Transcrire',
  'transcription.transcribeAgain': 'Retranscrire',
  'transcription.voicesIdentified':
    '{n} intervenant distingué. Les noms sont génériques : remplace-les dans la note, et ajoute les participants dans les propriétés de la réunion. | {n} intervenants distingués. Les noms sont génériques : remplace-les dans la note, et ajoute les participants dans les propriétés de la réunion.',
  'transcription.noSpeechDetected': "Aucune parole détectée dans l'enregistrement.",
  'transcription.diarisationFailed':
    'Transcription réussie, diarisation échouée : {erreur}',
  'transcription.label': 'Transcription',
  'transcription.description':
    'Transcrit l’enregistrement d’une réunion par whisper.cpp, en local. Peut aussi identifier les intervenants.',
  'transcription.transcribedOn': 'Transcrit le {date}.',
}

export default fr
