/**
 * Where one has been, and how to go back there.
 *
 * A single trail for the whole window, views and notes alike. The alternative
 * — a trail per tab, as a browser does — was weighed and dropped: here the
 * tabs hold notes only, while « Tableau de bord → une action → Revue » is one
 * continuous movement through the application. Splitting it would leave the
 * views, which are half the journey, with no history at all.
 *
 * Pure data: no reference to a component, nothing read from the vault. The
 * trail only says *where*; applying it is the interface's business.
 */
import type { MainView } from './views'

export type Place = { kind: 'view'; view: MainView } | { kind: 'note'; id: string }

export interface Trail {
  places: Place[]
  /** Index of the place one is at. Everything after it is « forward ». */
  i: number
}

/**
 * How far back one can go.
 *
 * Bounded, and generously: a trail is kept in memory for the life of a
 * session, and a run of several hours can hold thousands of steps.
 */
const DEPTH = 200

export const start = (place: Place): Trail => ({ places: [place], i: 0 })

export const at = (t: Trail): Place => t.places[t.i]

export const same = (a: Place, b: Place): boolean =>
  a.kind === 'view' && b.kind === 'view'
    ? a.view === b.view
    : a.kind === 'note' && b.kind === 'note'
      ? a.id === b.id
      : false

export const canGoBack = (t: Trail): boolean => t.i > 0
export const canGoForward = (t: Trail): boolean => t.i < t.places.length - 1

/**
 * Records a move.
 *
 * Arriving where one already is changes nothing — clicking « Revue » twice is
 * not two steps, and treating it as two would make « back » do nothing
 * visible, which reads as a broken button.
 *
 * Anything ahead is dropped, as in a browser: once one leaves on another
 * path, the one abandoned is no longer reachable.
 */
export function go(t: Trail, place: Place): Trail {
  if (same(at(t), place)) return t
  const places = [...t.places.slice(0, t.i + 1), place].slice(-DEPTH)
  return { places, i: places.length - 1 }
}

export const back = (t: Trail): Trail => (canGoBack(t) ? { ...t, i: t.i - 1 } : t)
export const forward = (t: Trail): Trail => (canGoForward(t) ? { ...t, i: t.i + 1 } : t)

/**
 * Removes a note from the trail — it has been deleted, or renamed.
 *
 * A closed tab is **not** a reason to forget: going back reopens the note,
 * which is what every browser does and what one expects from a « back ». A
 * note that no longer exists is another matter, and leaving it in the trail
 * would make the button report « no note matches » from time to time.
 */
export function forget(t: Trail, id: string): Trail {
  const removed = t.places.map((p, n) => ({ p, n })).filter(({ p }) => isNote(p, id))
  if (!removed.length) return t
  const places = t.places.filter((p) => !isNote(p, id))
  if (!places.length) return start({ kind: 'view', view: 'tableau' })
  // The index follows what was dropped before it, and never falls off the end.
  const before = removed.filter(({ n }) => n <= t.i).length
  return { places, i: Math.min(Math.max(t.i - before, 0), places.length - 1) }
}

/**
 * Follows a note that changed identifier.
 *
 * Renaming moves the file, so the trail would otherwise hold a path that no
 * longer resolves — the same wrong button as a deleted note, for a note that
 * is still right there.
 */
export function renameIn(t: Trail, from: string, to: string): Trail {
  if (!t.places.some((p) => isNote(p, from))) return t
  return {
    ...t,
    places: t.places.map((p) => (isNote(p, from) ? { kind: 'note', id: to } : p)),
  }
}

const isNote = (p: Place, id: string) => p.kind === 'note' && p.id === id
