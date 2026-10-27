/**
 * Deciding what has to be embedded, and reporting progress while it is.
 *
 * Kept apart from the adapters so the **policy** — what, in which order, how
 * many at a time — is testable without a model. Embedding a vault is the one
 * operation in this product that takes minutes rather than milliseconds, and
 * an operation that long has to be interruptible and has to say where it is.
 */
import type { Entity } from '../../../domain/types'
import { aReindexer } from './embedding'

export interface EtatIndexation {
  /** Notes whose vector is current. */
  aJour: number
  /** Notes still to embed. */
  restant: number
}

export type Stocke = Record<string, { modele: string; maj: string }>

/** Notes whose vector is missing or stale, oldest modification first. */
export function aEmbarquer(entities: Entity[], stocke: Stocke, modele: string): Entity[] {
  return entities
    .filter((e) => aReindexer(e, stocke[e.id], modele))
    .sort((a, b) => a.modified.localeCompare(b.modified))
}

export function etat(entities: Entity[], stocke: Stocke, modele: string): EtatIndexation {
  const restant = aEmbarquer(entities, stocke, modele).length
  return { aJour: entities.length - restant, restant }
}

/**
 * Batch size.
 *
 * Small on purpose: a vault is indexed in slices so progress moves visibly and
 * a cancel takes effect within a second. A large batch would be marginally
 * faster and would feel frozen.
 */
export const LOT = 8

/** Slices a list into batches, preserving order. */
export function lots<T>(liste: T[], taille = LOT): T[][] {
  const out: T[][] = []
  for (let i = 0; i < liste.length; i += taille) out.push(liste.slice(i, i + taille))
  return out
}
