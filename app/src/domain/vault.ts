/**
 * Reconciling the entity list with on-disk changes.
 *
 * Pure functions, extracted to be testable: this is the heart of incremental
 * reloading, and a mistake here would silently let the display drift away from
 * what the vault actually holds.
 */
import type { Entity } from './types'

/** Replaces the entity with the same identifier, or appends it if new. */
export function fusionner(list: Entity[], entity: Entity): Entity[] {
  const i = list.findIndex((e) => e.id === entity.id)
  if (i < 0) return [...list, entity]
  const output = [...list]
  output[i] = entity
  return output
}

export const without = (list: Entity[], id: string): Entity[] =>
  list.filter((e) => e.id !== id)

/**
 * Closes tabs whose note is gone and returns the tab to activate.
 *
 * `active` is left alone while it is still alive; otherwise we fall back to the
 * last remaining tab, or to nothing at all.
 */
export function reconcilierOnglets(
  openIds: string[],
  active: string | undefined,
  vivants: Iterable<string>,
): { openIds: string[]; active: string | undefined } {
  const existe = new Set(vivants)
  const restants = openIds.filter((id) => existe.has(id))
  return {
    openIds: restants,
    active: active && existe.has(active) ? active : restants.at(-1),
  }
}
