/**
 * Gantt chart: projects as bars, their actions as sub-rows.
 *
 * A Gantt needs a **start** as well as an end. Entities only carried the end
 * (`due`): using `created` as the start would draw false bars — the day a note
 * was created is not the day work began. Hence the `start` field, and the
 * explicit handling of its absence.
 */
import { shiftBy, isoDay } from './agenda'
import { progressByProject } from './kpi'
import {
  isActionOpen,
  isAction,
  isProject,
  type Action,
  type Entity,
  type Project,
} from './types'

export type GanttScale = 'jour' | 'semaine' | 'mois'

export interface GanttRow {
  entity: Project | Action
  /** 0 for a project, 1 for one of its actions. */
  level: 0 | 1
  /**
   * Index of the first day covered, within the window.
   * `null` when the entity has no start: it is then drawn as a milestone.
   */
  debutIndex: number | null
  /** Index of the last day covered, inclusive. */
  finIndex: number
  /** True when the entity starts before the window, or ends after it. */
  deborde: { before: boolean; after: boolean }
  milestones: { title: string; index: number; reached: boolean }[]
  /** Progress of a project, `null` when it has no actions at all. */
  progressOf: number | null
  finished: boolean
}

export interface Gantt {
  start: string
  dayCount: number
  rows: GanttRow[]
}

const day = (iso: string | undefined): string | null =>
  iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null

/** Nombre de dayCount entre two dates, en dayCount calendaires. */
function span(depuis: string, jusqu: string): number {
  const a = new Date(`${depuis}T12:00:00`)
  const b = new Date(`${jusqu}T12:00:00`)
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

/**
 * Places an entity within the window.
 *
 * Returns `null` when it does not show up at all — no start, no end, no
 * overlap.
 */
function place(
  start: string | null,
  end: string | null,
  window: string,
  dayCount: number,
): Pick<GanttRow, 'debutIndex' | 'finIndex' | 'deborde'> | null {
  // With no date at all, there is nothing to place.
  if (!start && !end) return null

  const latest = dayCount - 1

  if (!start) {
    const i = span(window, end!)
    if (i < 0 || i > latest) return null
    return { debutIndex: null, finIndex: i, deborde: { before: false, after: false } }
  }

  const rawStart = span(window, start)
  const rawEnd = end ? span(window, end) : rawStart
  // Entirely outside the window, on one side or the other.
  if (rawEnd < 0 || rawStart > latest) return null

  return {
    debutIndex: Math.max(0, rawStart),
    finIndex: Math.min(latest, Math.max(rawEnd, rawStart)),
    deborde: { before: rawStart < 0, after: rawEnd > latest },
  }
}

export interface GanttOptions {
  /** Include finished and abandoned projects. */
  whole?: boolean
}

/**
 * Builds the chart over a window of days.
 *
 * A project with no date at all is dropped: it has nothing to say on a time
 * axis. Its dated actions stay visible under it all the same.
 */
export function gantt(
  entities: Entity[],
  start: Date,
  dayCount: number,
  options: GanttOptions = {},
): Gantt {
  const window = isoDay(start)
  const rows: GanttRow[] = []

  const progress = new Map(
    progressByProject(entities).map((a) => [a.project.id, a.ratio]),
  )

  const actions = entities.filter(isAction)
  const projects = entities
    .filter(isProject)
    .filter((p) => options.whole || (p.status !== 'termine' && p.status !== 'abandonne'))
    .sort((a, b) => (a.start ?? a.due ?? '').localeCompare(b.start ?? b.due ?? ''))

  const addAction = (a: Action) => {
    const pos = place(day(a.start), day(a.due), window, dayCount)
    if (!pos) return
    rows.push({
      entity: a,
      level: 1,
      ...pos,
      milestones: [],
      progressOf: null,
      finished: !isActionOpen(a),
    })
  }

  for (const project of projects) {
    const pos = place(day(project.start), day(project.due), window, dayCount)
    const own = actions.filter((a) => a.project === project.id)

    if (pos) {
      rows.push({
        entity: project,
        level: 0,
        ...pos,
        milestones: project.milestones
          .map((j) => ({ title: j.title, iso: day(j.due), reached: j.reached }))
          .filter(
            (j): j is { title: string; iso: string; reached: boolean } => j.iso !== null,
          )
          .map((j) => ({
            title: j.title,
            index: span(window, j.iso),
            reached: j.reached,
          }))
          .filter((j) => j.index >= 0 && j.index < dayCount),
        progressOf: progress.get(project.id) ?? null,
        finished: project.status === 'termine' || project.status === 'abandonne',
      })
    }
    // Actions follow their project even when the project itself has no place:
    // their own dates are still information.
    own.forEach(addAction)
  }

  const orphans = actions.filter(
    (a) => !a.project || !projects.some((p) => p.id === a.project),
  )
  orphans.forEach(addAction)

  return { start: window, dayCount, rows }
}

/** Default window: the Monday a fortnight ago, spanning `semaines` weeks. */
export function windowFrom(
  anchor: Date,
  weeks: number,
): { start: Date; dayCount: number } {
  const d = new Date(anchor)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return { start: shiftBy(d, -14), dayCount: weeks * 7 }
}
