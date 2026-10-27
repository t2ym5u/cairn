/**
 * A deterministic fake embedder: a hash of the words, not a model.
 *
 * Enough to exercise indexing and ranking without Ollama — two texts sharing
 * words come out closer than two that share none, which is the only property
 * the interface related on.
 */
import type { EmbedderPort } from '../../../ports'

const TAILLE = 64

const fingerprint = (texte: string): Float32Array => {
  const v = new Float32Array(TAILLE)
  for (const mot of texte.toLowerCase().split(/\W+/).filter(Boolean)) {
    let h = 0
    for (let i = 0; i < mot.length; i++) h = (h * 31 + mot.charCodeAt(i)) | 0
    v[Math.abs(h) % TAILLE] += 1
  }
  return v
}

export const mockEmbedder: EmbedderPort = {
  modele: 'factice',
  async disponible() {
    return true
  },
  async plonger(textes) {
    return textes.map(fingerprint)
  },
}
