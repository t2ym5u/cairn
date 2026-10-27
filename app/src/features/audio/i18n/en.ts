/**
 * Messages for « audio », in English. A missing key falls back on `fr.ts`.
 */
import type { Messages } from '../../../domain/i18n'

const en: Messages = {
  'audio.aucuneEntreeAudioDetectee': 'No audio input detected.',
  'audio.demarrerLEnregistrement': 'Start recording',
  'audio.niveauDEntree': 'input level',
  'audio.selectionneLeMicroEtPour':
    'Pick the microphone and, to capture a call, the device carrying system audio (BlackHole).',
  'audio.sonSysteme': 'system audio',
  'audio.label': 'Audio recording',
  'audio.description':
    'Captures the microphone and system audio (through BlackHole) and drops the file into the vault, attached to a meeting created to carry it.',
}

export default en
