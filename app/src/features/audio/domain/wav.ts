/**
 * 16-bit PCM WAV encoding.
 *
 * whisper.cpp only accepts 16 kHz mono WAV. Rather than depend on ffmpeg, the
 * conversion happens in the webview (Web Audio API) and the encoding here — in
 * plain TypeScript, so testable without a browser.
 */

export const TAUX_WHISPER = 16_000

const ecrireTexte = (view: DataView, decalage: number, text: string) => {
  for (let i = 0; i < text.length; i++) view.setUint8(decalage + i, text.charCodeAt(i))
}

/**
 * Encodes mono samples into signed 16-bit PCM WAV.
 *
 * Values outside [-1, 1] are clipped: an overflow would wrap around in integer
 * arithmetic and produce an audible crackle.
 */
export function encoderWav(echantillons: Float32Array, taux = TAUX_WHISPER): Uint8Array {
  const octetsDonnees = echantillons.length * 2
  const tampon = new ArrayBuffer(44 + octetsDonnees)
  const view = new DataView(tampon)

  ecrireTexte(view, 0, 'RIFF')
  view.setUint32(4, 36 + octetsDonnees, true)
  ecrireTexte(view, 8, 'WAVE')
  ecrireTexte(view, 12, 'fmt ')
  view.setUint32(16, 16, true) // size of the fmt chunk
  view.setUint16(20, 1, true) // PCM integer
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, taux, true)
  view.setUint32(28, taux * 2, true) // octets par seconde
  view.setUint16(32, 2, true) // alignement de bloc
  view.setUint16(34, 16, true) // bits per sample
  ecrireTexte(view, 36, 'data')
  view.setUint32(40, octetsDonnees, true)

  for (let i = 0; i < echantillons.length; i++) {
    const v = Math.max(-1, Math.min(1, echantillons[i]))
    view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true)
  }
  return new Uint8Array(tampon)
}
