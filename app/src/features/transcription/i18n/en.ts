/**
 * Messages de « transcription », en anglais. Une clé absente retombe sur `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'transcription.allemand': 'German',
  'transcription.anglais': 'English',
  'transcription.attribuerChaquePassageAUn': 'Attribute each passage to a speaker',
  'transcription.espagnol': 'Spanish',
  'transcription.francais': 'French',
  'transcription.identificationDesIntervenants': 'Identifying speakers…',
  'transcription.intervenants': 'speakers',
  'transcription.ouvrirLEnregistrementDansL':
    'Open the recording in the default application',
  'transcription.transcrire': 'Transcribe',
  'transcription.retranscrire': 'Transcribe again',
  'transcription.voixDistinguees':
    '{n} speaker identified. The names are generic: replace them in the note, and add the participants in the meeting’s properties. | {n} speakers identified. The names are generic: replace them in the note, and add the participants in the meeting’s properties.',
  'transcription.aucuneParoleDetectee': 'No speech detected in the recording.',
  'transcription.diarisationEchouee':
    'Transcription succeeded, diarisation failed: {erreur}',
  'transcription.label': 'Transcription',
  'transcription.description':
    'Transcribes a meeting’s recording with whisper.cpp, locally. Can also identify the speakers.',
}

export default en
