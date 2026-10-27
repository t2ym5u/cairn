/**
 * Converts a recording into the format whisper.cpp expects: 16 kHz mono PCM.
 *
 * Everything happens in the webview through the Web Audio API — **no ffmpeg
 * dependency**. The webview's decoder reads the AAC produced by WKWebView just
 * as it reads the Opus produced elsewhere, which covers every recording format.
 */
import { WHISPER_RATE } from '../domain/wav'
import { DisplayableError } from '../../../domain/errors'

export interface AudioDecode {
  echantillons: Float32Array
  /** Duration in seconds, used to estimate transcription progress. */
  duration: number
}

/**
 * Decodes, resamples to 16 kHz and folds down to mono.
 *
 * The fold is an average of the channels: in a meeting the local voice and the
 * call's often sit on separate channels, and keeping only one would lose half
 * the conversation.
 */
export async function toMono16k(octets: Uint8Array): Promise<AudioDecode> {
  const context = new AudioContext()
  let decode: AudioBuffer
  try {
    // `decodeAudioData` consumes the buffer, so it gets a copy.
    decode = await context.decodeAudioData(octets.slice().buffer as ArrayBuffer)
  } catch (e) {
    await context.close()
    throw new DisplayableError('erreur.audioNonDecodable', {
      detail: e instanceof Error ? e.message : String(e),
    })
  }
  await context.close()

  const longueur = Math.ceil(decode.duration * WHISPER_RATE)
  if (!longueur) throw new DisplayableError('erreur.enregistrementVide')

  const hors = new OfflineAudioContext(1, longueur, WHISPER_RATE)
  const source = hors.createBufferSource()
  source.buffer = decode
  source.connect(hors.destination)
  source.start()
  const rendu = await hors.startRendering()

  return { echantillons: rendu.getChannelData(0), duration: decode.duration }
}
