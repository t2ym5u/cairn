/**
 * Layouts a `hub` block can draw, beyond a table.
 *
 * All of them take the entities the block's query returned and arrange them —
 * they never query anything themselves. That separation is what lets a note
 * hold a calendar of *its own subject* rather than a global view the reader
 * has to filter again.
 */
import { shiftBy, isoDay } from '../../../domain/agenda'
import { isAction, isMeeting, isProject, type Entity } from '../../../domain/types'

/* ------------------------------------------------------------ calendrier */

/**
 * The date an entity sits on, in a calendar.
 *
 * One date per entity, deliberately: a project with a start *and* a due date
 * would otherwise appear twice, and a calendar square showing the same project
 * twice tells the reader nothing. The Gantt view is what shows a span.
 */
export function calendarDate(e: Entity): string | undefined {
  if (isAction(e) || isProject(e)) return e.due?.slice(0, 10)
  if (isMeeting(e) || e.type === 'decision') {
    return (e as { date?: string }).date?.slice(0, 10)
  }
  return undefined
}

export interface GridDay {
  /** `YYYY-MM-DD`. */
  date: string
  /** Whether the day belongs to the anchor's month, or pads the grid. */
  outsideMonth: boolean
  entities: Entity[]
}

/**
 * The month grid containing `anchor`, Monday first.
 *
 * Always whole weeks, so the grid is rectangular: a month starting on a
 * Saturday would otherwise leave a ragged first row.
 */
export function grid(entities: Entity[], anchor: Date): GridDay[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  // `getDay()` counts from Sunday; we count from Monday.
  const depuis = shiftBy(first, -((first.getDay() + 6) % 7))

  const latest = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
  const jusqu = shiftBy(latest, 6 - ((latest.getDay() + 6) % 7))

  const dayCount = Math.round((jusqu.getTime() - depuis.getTime()) / 86_400_000) + 1

  const par = new Map<string, Entity[]>()
  for (const e of entities) {
    const d = calendarDate(e)
    if (d) par.set(d, [...(par.get(d) ?? []), e])
  }

  return Array.from({ length: dayCount }, (_, i) => {
    const day = shiftBy(depuis, i)
    const date = isoDay(day)
    return {
      date,
      outsideMonth: day.getMonth() !== anchor.getMonth(),
      entities: (par.get(date) ?? []).sort((a, b) =>
        a.title.localeCompare(b.title, 'fr'),
      ),
    }
  })
}

/* --------------------------------------------------------------- colonnes */

export interface Column {
  /** The field value, or `''` for the entities that have none. */
  value: string
  entities: Entity[]
}

/**
 * Groups entities into columns by one field.
 *
 * `order` fixes the column order — a status board where « fait » drifts left
 * of « à faire » because the alphabet says so is worse than no board. Values
 * outside `order` follow, alphabetically; the entities with no value come
 * last, in a column of their own rather than silently dropped.
 */
export function colonnes(
  entities: Entity[],
  champ: string,
  order: readonly string[] = [],
): Column[] {
  const par = new Map<string, Entity[]>()
  for (const e of entities) {
    const raw = (e as unknown as Record<string, unknown>)[champ]
    const value = raw === undefined || raw === null ? '' : String(raw)
    par.set(value, [...(par.get(value) ?? []), e])
  }

  const rank = (v: string) => {
    if (v === '') return Number.MAX_SAFE_INTEGER
    const i = order.indexOf(v)
    return i >= 0 ? i : order.length
  }

  return [...par]
    .map(([value, liste]) => ({
      value,
      entities: liste.sort((a, b) => a.title.localeCompare(b.title, 'fr')),
    }))
    .sort(
      (a, b) => rank(a.value) - rank(b.value) || a.value.localeCompare(b.value, 'fr'),
    )
}

/* ------------------------------------------------------------ timeline */

export interface Moment {
  /** `YYYY-MM`. */
  monthOf: string
  entities: Entity[]
}

/**
 * Groups entities by month, most recent first.
 *
 * Anything with no calendar date is left out: a timeline entry with no date
 * has no place on a timeline, and showing it at the end would suggest one.
 */
export function timeline(entities: Entity[]): Moment[] {
  const par = new Map<string, Entity[]>()
  for (const e of entities) {
    const d = calendarDate(e)
    if (!d) continue
    const monthOf = d.slice(0, 7)
    par.set(monthOf, [...(par.get(monthOf) ?? []), e])
  }
  return [...par]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([monthOf, liste]) => ({
      monthOf,
      entities: liste.sort((a, b) =>
        (calendarDate(b) ?? '').localeCompare(calendarDate(a) ?? ''),
      ),
    }))
}
