/**
 * Messages for « audio », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'audio.noInput': 'No audio input detected.',
  'audio.record': 'Record',
  'audio.stop': 'Stop {duration}',
  'audio.startRecording': 'Start recording',
  'audio.inputLevel': 'input level',
  'audio.deviceHint':
    'Pick the microphone and, to capture a call, the device carrying system audio (BlackHole).',
  'audio.systemAudio': 'system audio',
  'audio.label': 'Audio recording',
  'audio.description':
    'Captures the microphone and system audio (through BlackHole) and drops the file into the vault, attached to a meeting created to carry it.',
}

export default en
