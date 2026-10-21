/**
 * Encodage WAV PCM 16 bits.
 *
 * whisper.cpp n'accepte que du WAV 16 kHz mono. Plutôt que de dépendre de
 * ffmpeg, la conversion se fait dans le webview (API Web Audio) et
 * l'encodage ici — en TypeScript pur, donc testable sans navigateur.
 */

export const TAUX_WHISPER = 16_000

const ecrireTexte = (view: DataView, decalage: number, text: string) => {
  for (let i = 0; i < text.length; i++) view.setUint8(decalage + i, text.charCodeAt(i))
}

/**
 * Encode des échantillons mono en WAV PCM 16 bits signé.
 *
 * Les valeurs hors de [-1, 1] sont écrêtées : un dépassement produirait un
 * repliement en entier et donc un craquement audible.
 */
export function encoderWav(echantillons: Float32Array, taux = TAUX_WHISPER): Uint8Array {
  const octetsDonnees = echantillons.length * 2
  const tampon = new ArrayBuffer(44 + octetsDonnees)
  const view = new DataView(tampon)

  ecrireTexte(view, 0, 'RIFF')
  view.setUint32(4, 36 + octetsDonnees, true)
  ecrireTexte(view, 8, 'WAVE')
  ecrireTexte(view, 12, 'fmt ')
  view.setUint32(16, 16, true) // taille du bloc fmt
  view.setUint16(20, 1, true) // PCM entier
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, taux, true)
  view.setUint32(28, taux * 2, true) // octets par seconde
  view.setUint16(32, 2, true) // alignement de bloc
  view.setUint16(34, 16, true) // bits par échantillon
  ecrireTexte(view, 36, 'data')
  view.setUint32(40, octetsDonnees, true)

  for (let i = 0; i < echantillons.length; i++) {
    const v = Math.max(-1, Math.min(1, echantillons[i]))
    view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true)
  }
  return new Uint8Array(tampon)
}
