/**
 * A colour per active project, for the weekly check-in: red, amber, green.
 *
 * **Computed, never typed.** A traffic light one sets by hand says how one
 * feels about a project; this one says what its fields say, so it cannot be
 * left green out of optimism. Nothing new is asked of the user: due dates,
 * statuses and modification dates already carry the signal.
 *
 * Red is what has already gone wrong: the project's due date has passed, or
 * one of its open actions has. Amber is what is about to: the due date is near
 * with work left, a wait has dragged on, nothing is planned, or nothing has
 * moved for a while. Each colour comes with its reasons, because « amber » on
 * its own tells nobody what to do.
 *
 * The thresholds are defaults, to be tuned once the colours have met a real
 * vault.
 */
import { dormantProjects } from './kpi'
import { isAction, isActionOpen, type Entity, type Project } from './types'

const JOUR = 86_400_000

export type Health = 'rouge' | 'orange' | 'vert'

export interface HealthReason {
  /** `health.<name>`, resolved by the interface. */
  cle: string
  params: Record<string, string | number>
}

export interface ProjectHealth {
  level: Health
  /** Most serious first. Empty when green. */
  reasons: HealthReason[]
}

export interface HealthThresholds {
  /** Days before the project's due date when open work turns it amber. */
  dueSoon: number
  /** Days an action may wait on someone before the wait counts as dragging. */
  waitingTooLong: number
  /** Days without any activity, as for the dashboard's dormant projects. */
  dormant: number
}

export const HEALTH_DEFAULTS: HealthThresholds = {
  dueSoon: 14,
  waitingTooLong: 14,
  dormant: 30,
}

/**
 * Whole days from `now` to a vault date, read at midday on both ends as
 * elsewhere: a bare day against a timestamp otherwise lands a day off.
 * Positive in the future, negative in the past.
 */
function daysUntil(date: string, now: number): number {
  const d = Date.parse(`${date.slice(0, 10)}T12:00:00`)
  const midi = new Date(now)
  midi.setHours(12, 0, 0, 0)
  return Math.round((d - midi.getTime()) / JOUR)
}

/** The colour of an active project; `null` for any other status. */
export function projectHealth(
  project: Project,
  entities: Entity[],
  now = Date.now(),
  thresholds: HealthThresholds = HEALTH_DEFAULTS,
): ProjectHealth | null {
  if (project.status !== 'actif') return null

  const open = entities
    .filter(isAction)
    .filter((a) => a.project === project.id && isActionOpen(a))
  const red: HealthReason[] = []
  const amber: HealthReason[] = []

  if (project.due) {
    const left = daysUntil(project.due, now)
    if (left < 0) red.push({ cle: 'health.projectOverdue', params: { n: -left } })
    else if (left <= thresholds.dueSoon && open.length)
      amber.push({
        cle: 'health.dueSoon',
        // `n` drives the plural, so it counts the actions; the days go apart.
        params: { n: open.length, days: left },
      })
  }

  const late = open.filter((a) => a.due && daysUntil(a.due, now) < 0)
  if (late.length) red.push({ cle: 'health.actionsOverdue', params: { n: late.length } })

  const stuck = open.filter(
    (a) =>
      a.status === 'en-attente' &&
      -daysUntil(a.modified, now) >= thresholds.waitingTooLong,
  )
  if (stuck.length)
    amber.push({
      cle: 'health.waitingTooLong',
      params: { n: stuck.length, days: thresholds.waitingTooLong },
    })

  if (!open.length) amber.push({ cle: 'health.nothingPlanned', params: {} })

  const asleep = dormantProjects(entities, thresholds.dormant, now).find(
    (d) => d.project.id === project.id,
  )
  if (asleep) amber.push({ cle: 'health.dormant', params: { n: asleep.days } })

  const level: Health = red.length ? 'rouge' : amber.length ? 'orange' : 'vert'
  return { level, reasons: [...red, ...amber] }
}
