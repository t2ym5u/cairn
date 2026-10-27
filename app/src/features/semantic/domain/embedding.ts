/**
 * Semantic search: what to embed, and how to compare.
 *
 * No `sqlite-vec` (ADR-0005): vectors are stored as BLOBs and the cosine is
 * computed in TypeScript, brute force. On a personal vault — a few thousand
 * notes — that is milliseconds. The extension would only start to matter past
 * several hundred thousand documents, which is out of this product's reach.
 *
 * Everything here is a pure function of a note's text: the model that produces
 * the vectors lives behind `EmbedderPort`, and this module never calls it.
 */
import type { Entity } from '../../../domain/types'

/**
 * Characters handed to the model.
 *
 * A bound, not a preference: an hour of transcript is tens of thousands of
 * characters, and an embedding model truncates silently past its window. A cut
 * we choose beats one we discover.
 */
export const LONGUEUR_MAX = 2000

const DELIMITEUR_YAML = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/
const CODE_FENCE = /^```[\s\S]*?^```$/gm

/**
 * The text that represents a note.
 *
 * Title first and repeated nowhere else: it carries more meaning per character
 * than anything in the body. Code fences are dropped — a note about a meeting
 * should not match on the `console.log` it happens to contain.
 */
export function texteAIndexer(e: Entity): string {
  const corps = e.content
    .replace(DELIMITEUR_YAML, '')
    .replace(CODE_FENCE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const tags = e.tags.length ? ` (${e.tags.join(', ')})` : ''
  return `${e.title}${tags}\n\n${corps}`.slice(0, LONGUEUR_MAX)
}

/** Cosine similarity. Zero for mismatched or empty vectors, never `NaN`. */
export function cosinus(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length || !a.length) return 0
  let produit = 0
  let normeA = 0
  let normeB = 0
  for (let i = 0; i < a.length; i++) {
    produit += a[i] * b[i]
    normeA += a[i] * a[i]
    normeB += b[i] * b[i]
  }
  const d = Math.sqrt(normeA) * Math.sqrt(normeB)
  return d === 0 ? 0 : produit / d
}

export interface Voisin {
  id: string
  score: number
}

/**
 * The closest vectors to a query.
 *
 * `seuil` is what separates « related » from « the least unrelated »: without
 * it, a query about cooking in a work vault still returns twenty notes, each
 * with a confident-looking rank. Returning nothing is the honest answer.
 */
export function plusProches(
  requete: Float32Array,
  vecteurs: { id: string; vecteur: Float32Array }[],
  limite = 20,
  seuil = 0.3,
): Voisin[] {
  return vecteurs
    .map((v) => ({ id: v.id, score: cosinus(requete, v.vecteur) }))
    .filter((v) => v.score >= seuil)
    .sort((a, b) => b.score - a.score)
    .slice(0, limite)
}

/* -------------------------------------------------------------- stockage */

/** A vector as SQLite stores it: the raw bytes of a `Float32Array`. */
export const versOctets = (v: Float32Array): number[] => [
  ...new Uint8Array(v.buffer, v.byteOffset, v.byteLength),
]

/** The reverse. A length that is not a multiple of four is not a vector. */
export function versVecteur(octets: number[]): Float32Array {
  if (octets.length % 4 !== 0) return new Float32Array(0)
  return new Float32Array(new Uint8Array(octets).buffer)
}

/**
 * Whether a note's vector has to be recomputed.
 *
 * Changing model invalidates everything: two models do not share a space, and
 * comparing across them produces scores that look plausible and mean nothing.
 */
export const aReindexer = (
  note: { modified: string },
  stocke: { modele: string; maj: string } | undefined,
  modele: string,
): boolean => !stocke || stocke.modele !== modele || stocke.maj < note.modified
