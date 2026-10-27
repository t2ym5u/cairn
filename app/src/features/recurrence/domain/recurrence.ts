/**
 * Recurring actions and meetings.
 *
 * **A recurrence is not a series of notes.** Creating fifty-two notes for a
 * weekly one-to-one would fill the vault with records of things that have not
 * happened, and every indicator with them. A recurring note is therefore one
 * note, and completing it **moves it** to its next date — the next occurrence
 * exists only once the previous one is settled.
 *
 * The cost is honest: there is no history of past occurrences. Anyone wanting
 * one writes a meeting note, which is what meeting notes are for.
 */
import { decaler } from '../../../domain/agenda'

export const CADENCES = [
  'quotidien',
  'hebdomadaire',
  'bimensuel',
  'mensuel',
  'trimestriel',
  'annuel',
] as const
export type Cadence = (typeof CADENCES)[number]

export const isCadence = (v: unknown): v is Cadence =>
  (CADENCES as readonly string[]).includes(String(v))

/**
 * The next date, in **calendar** arithmetic.
 *
 * `Date.setDate` and `setMonth`, never an addition of milliseconds: a week is
 * not always 7 × 86 400 000 ms, and at a daylight-saving change the addition
 * lands a day off — which is exactly how a recurring action drifts out of its
 * day.
 */
export function next(iso: string, cadence: Cadence): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(d.getTime())) return iso

  switch (cadence) {
    case 'quotidien':
      return jour(decaler(d, 1))
    case 'hebdomadaire':
      return jour(decaler(d, 7))
    case 'bimensuel':
      return jour(decaler(d, 14))
    case 'mensuel':
      return jour(mois(d, 1))
    case 'trimestriel':
      return jour(mois(d, 3))
    case 'annuel':
      return jour(mois(d, 12))
  }
}

/**
 * Adds months, keeping the day of the month when it exists.
 *
 * The 31st of a month followed by a 30-day one would otherwise roll into the
 * next month — a monthly action on the 31st would skip February entirely and
 * come back on the 3rd of March.
 */
function mois(d: Date, n: number): Date {
  const dayOfMonth = d.getDate()
  const out = new Date(d)
  out.setDate(1)
  out.setMonth(out.getMonth() + n)
  const dernier = new Date(out.getFullYear(), out.getMonth() + 1, 0).getDate()
  out.setDate(Math.min(dayOfMonth, dernier))
  return out
}

const jour = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`

export interface Recurring {
  status: string
  due?: string
  date?: string
  recurrence?: string
}

/**
 * What a settled recurring note becomes.
 *
 * Returns `null` when nothing is due: a note with no recurrence, or one that
 * has not been completed. The caller writes the result, so the decision stays
 * testable without a vault.
 */
export function respawn<T extends Recurring>(
  note: T,
  fait: readonly string[] = ['fait'],
): Partial<T> | null {
  if (!isCadence(note.recurrence)) return null
  if (!fait.includes(note.status)) return null

  const anchor = note.due ?? note.date
  if (!anchor) return null

  const date = next(anchor, note.recurrence)
  // La note repart à faire, à sa nouvelle date : une récurrence réglée est
  // une récurrence qui recommence, pas une qui disparaît.
  return {
    ...(note.due !== undefined ? { due: date } : { date: date }),
    status: note.due !== undefined ? 'a-faire' : note.status,
  } as Partial<T>
}
