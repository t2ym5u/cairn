/**
 * Messages for « transcription », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'transcription.german': 'German',
  'transcription.english': 'English',
  'transcription.attributeToSpeaker': 'Attribute each passage to a speaker',
  'transcription.spanish': 'Spanish',
  'transcription.french': 'French',
  'transcription.identifyingSpeakers': 'Identifying speakers…',
  'transcription.speakers': 'speakers',
  'transcription.openRecording': 'Open the recording in the default application',
  'transcription.transcribe': 'Transcribe',
  'transcription.transcribeAgain': 'Transcribe again',
  'transcription.voicesIdentified':
    '{n} speaker identified. The names are generic: replace them in the note, and add the participants in the meeting’s properties. | {n} speakers identified. The names are generic: replace them in the note, and add the participants in the meeting’s properties.',
  'transcription.noSpeechDetected': 'No speech detected in the recording.',
  'transcription.diarisationFailed':
    'Transcription succeeded, diarisation failed: {erreur}',
  'transcription.label': 'Transcription',
  'transcription.description':
    'Transcribes a meeting’s recording with whisper.cpp, locally. Can also identify the speakers.',
  'transcription.transcribedOn': 'Transcribed on {date}.',
}

export default en
