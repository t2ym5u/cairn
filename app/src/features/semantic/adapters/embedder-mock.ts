/**
 * A deterministic fake embedder: a hash of the words, not a model.
 *
 * Enough to exercise indexing and ranking without Ollama — two texts sharing
 * words come out closer than two that share none, which is the only property
 * the interface related on.
 */
import type { EmbedderPort } from '../../../ports'

const SIZE = 64

const fingerprint = (textOf: string): Float32Array => {
  const v = new Float32Array(SIZE)
  for (const word of textOf.toLowerCase().split(/\W+/).filter(Boolean)) {
    let h = 0
    for (let i = 0; i < word.length; i++) h = (h * 31 + word.charCodeAt(i)) | 0
    v[Math.abs(h) % SIZE] += 1
  }
  return v
}

export const mockEmbedder: EmbedderPort = {
  model: 'factice',
  async available() {
    return true
  },
  async plonger(textes) {
    return textes.map(fingerprint)
  },
}
