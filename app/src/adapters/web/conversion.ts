/**
 * Conversion d'un enregistrement vers le format attendu par whisper.cpp :
 * PCM 16 kHz mono.
 *
 * Tout se fait dans le webview via l'API Web Audio — **aucune dépendance à
 * ffmpeg**. Le décodeur du webview sait lire l'AAC produit par WKWebView comme
 * l'Opus produit ailleurs, ce qui couvre tous les formats d'enregistrement.
 */
import { TAUX_WHISPER } from '../../domain/wav'

export interface AudioDecode {
  echantillons: Float32Array
  /** Durée en secondes, utile pour estimer l'avancement de la transcription. */
  duree: number
}

/**
 * Décode, rééchantillonne à 16 kHz et replie en mono.
 *
 * Le repliement est une moyenne des canaux : sur une réunion, la voix locale et
 * celle de la visio sont souvent sur des canaux distincts, et n'en garder qu'un
 * perdrait la moitié de la conversation.
 */
export async function versMono16k(octets: Uint8Array): Promise<AudioDecode> {
  const context = new AudioContext()
  let decode: AudioBuffer
  try {
    // `decodeAudioData` consomme le tampon : on lui en passe une copie.
    decode = await context.decodeAudioData(octets.slice().buffer as ArrayBuffer)
  } catch (e) {
    await context.close()
    throw new Error(
      `Format audio non décodable par le webview : ${e instanceof Error ? e.message : String(e)}`,
    )
  }
  await context.close()

  const longueur = Math.ceil((decode.duration * TAUX_WHISPER))
  if (!longueur) throw new Error('Enregistrement vide.')

  const hors = new OfflineAudioContext(1, longueur, TAUX_WHISPER)
  const source = hors.createBufferSource()
  source.buffer = decode
  source.connect(hors.destination)
  source.start()
  const rendu = await hors.startRendering()

  return { echantillons: rendu.getChannelData(0), duree: decode.duration }
}
