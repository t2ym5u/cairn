/**
 * Encodage WAV PCM 16 bits.
 *
 * whisper.cpp n'accepte que du WAV 16 kHz mono. Plutôt que de dépendre de
 * ffmpeg, la conversion se fait dans le webview (API Web Audio) et
 * l'encodage ici — en TypeScript pur, donc testable sans navigateur.
 */

export const TAUX_WHISPER = 16_000

const ecrireTexte = (vue: DataView, decalage: number, texte: string) => {
  for (let i = 0; i < texte.length; i++) vue.setUint8(decalage + i, texte.charCodeAt(i))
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
  const vue = new DataView(tampon)

  ecrireTexte(vue, 0, 'RIFF')
  vue.setUint32(4, 36 + octetsDonnees, true)
  ecrireTexte(vue, 8, 'WAVE')
  ecrireTexte(vue, 12, 'fmt ')
  vue.setUint32(16, 16, true) // taille du bloc fmt
  vue.setUint16(20, 1, true) // PCM entier
  vue.setUint16(22, 1, true) // mono
  vue.setUint32(24, taux, true)
  vue.setUint32(28, taux * 2, true) // octets par seconde
  vue.setUint16(32, 2, true) // alignement de bloc
  vue.setUint16(34, 16, true) // bits par échantillon
  ecrireTexte(vue, 36, 'data')
  vue.setUint32(40, octetsDonnees, true)

  for (let i = 0; i < echantillons.length; i++) {
    const v = Math.max(-1, Math.min(1, echantillons[i]))
    vue.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true)
  }
  return new Uint8Array(tampon)
}
