/**
 * The weekly review: the moment where scatter is looked at.
 *
 * **A dashboard shows; a review asks.** Every number here already exists on
 * the dashboard, and has been there for weeks without changing anything —
 * because a figure one walks past is a figure one stops seeing. The review
 * turns each of them into a question with a small number of answers, and ends.
 *
 * Three properties decide whether this survives contact with a busy week:
 *
 * - **It is finite.** A fixed sequence of steps, each with a count, and an
 *   end. A list that never empties is abandoned by the second week.
 * - **Each item is settled in place.** Having to navigate away loses the
 *   thread, and the thread is the whole value.
 * - **Its absence is itself an indicator.** A ritual nothing reminds you of
 *   is a ritual you stop doing, and nobody notices — which is exactly how the
 *   methods stacked on top of Obsidian collapse.
 */
import {
  type Action,
  type Entity,
  isAction,
  isDecision,
  isMeeting,
  isProject,
  type Project,
} from '../../api'

const JOUR = 86_400_000

/** Order matters: from what scatters most to what merely drifts. */
export const STEPS = [
  'inbox',
  'orphans',
  'sansEcheance',
  'attente',
  'dormants',
  'tropDeProjets',
  'reunionsSansSuite',
] as const
export type Step = (typeof STEPS)[number]

export interface ReviewGroup {
  step: Step
  entities: Entity[]
}

export interface ReviewContext {
  dormantThreshold: number
  projectLimit: number
  now?: number
}

/** A capture that has not been typed yet: still a `note`, still tagged. */
export const isCapture = (e: Entity): boolean =>
  e.type === 'note' && e.tags.includes('capture')

/**
 * An orphan note: attached to no project.
 *
 * Captures are excluded — they have their own step, and counting them twice
 * would make the review look twice as long as it is.
 */
const isOrphan = (e: Entity): boolean =>
  e.type === 'note' && !isCapture(e) && !(e as { project?: string }).project

/** Days back a meeting is looked at: about two weekly reviews. */
export const MEETING_WINDOW = 14

/** The tag that settles a meeting known to have produced nothing to do. */
export const NO_FOLLOW_UP = 'sans-suite'

/** A ticked or unticked task with something written after the box. */
const FILLED_TASK = /^\s*[-*]\s+\[[ xX]\]\s+\S/m

/**
 * Recent meetings that produced nothing: no action, no decision linked to
 * them, no task written in their minutes.
 *
 * A meeting is judged by what it produces, not by what was said in it — and
 * one that keeps producing nothing should be dropped, or replaced by a
 * message. Only the last two weeks, and only meetings already held: the
 * review is about this week, not an audit of the year. The empty `- [ ]` of
 * the minutes template does not count as a task.
 */
export function meetingsWithoutFollowUp(entities: Entity[], now = Date.now()): Entity[] {
  // Compared by calendar day: a meeting dated today counts whatever the hour,
  // and whatever the time zone (comparing instants failed under UTC).
  const day = (t: number) => {
    const d = new Date(t)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const today = day(now)
  const since = day(now - MEETING_WINDOW * JOUR)
  const produced = new Set(
    entities
      .filter((e) => isAction(e) || isDecision(e))
      .map((e) => (e as { meeting?: string }).meeting)
      .filter(Boolean),
  )
  return entities.filter(isMeeting).filter((m) => {
    const held = m.date.slice(0, 10)
    return (
      held <= today &&
      held >= since &&
      !m.tags.includes(NO_FOLLOW_UP) &&
      !produced.has(m.id) &&
      !FILLED_TASK.test(m.content)
    )
  })
}

/**
 * Active projects beyond the limit, **least recently touched first**.
 *
 * The order is the recommendation: what one has not touched in a month is
 * what one should pause, not what one happens to have opened last.
 */
export function projectsBeyond(entities: Entity[], limite: number): Project[] {
  const actifs = entities
    .filter(isProject)
    .filter((p) => p.status === 'actif')
    .sort((a, b) => a.modified.localeCompare(b.modified))
  return actifs.length > limite ? actifs.slice(0, actifs.length - limite) : []
}

/**
 * The review, step by step.
 *
 * Empty steps are dropped: showing « 0 orphan notes » rewards nobody and
 * lengthens a list whose shortness is the point.
 */
export function review(entities: Entity[], ctx: ReviewContext): ReviewGroup[] {
  const now = ctx.now ?? Date.now()
  const dormant = now - ctx.dormantThreshold * JOUR

  const par: Record<Step, Entity[]> = {
    inbox: entities.filter(isCapture),
    orphans: entities.filter(isOrphan),
    sansEcheance: entities
      .filter(isAction)
      .filter((a) => a.status === 'a-faire' || a.status === 'en-cours')
      .filter((a) => !a.due),
    attente: entities.filter(isAction).filter((a) => a.status === 'en-attente'),
    dormants: entities
      .filter(isProject)
      .filter((p) => p.status === 'actif')
      .filter((p) => Date.parse(p.modified) < dormant),
    tropDeProjets: projectsBeyond(entities, ctx.projectLimit),
    reunionsSansSuite: meetingsWithoutFollowUp(entities, now),
  }

  return STEPS.map((step) => ({ step, entities: par[step] })).filter(
    (g) => g.entities.length > 0,
  )
}

/** Total number of things to settle. Zero means the review is done. */
export const toSettle = (groupes: ReviewGroup[]): number =>
  groupes.reduce((n, g) => n + g.entities.length, 0)

/* ----------------------------------------------------------- la cadence */

/**
 * Days since the last review, or `null` if there has never been one.
 *
 * Calendar arithmetic, like everywhere else: a week is not always
 * 7 × 86 400 000 ms (ADR-0011).
 */
export function daysSince(last: string, now = Date.now()): number | null {
  const d = Date.parse(`${last.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(d)) return null
  const midi = new Date(now)
  midi.setHours(12, 0, 0, 0)
  return Math.max(0, Math.round((midi.getTime() - d) / JOUR))
}

/**
 * Working days since the last review — Saturdays and Sundays skipped.
 *
 * Counts the days **after** the last review up to today, which is what makes
 * « every three working days » mean what one expects: reviewed on Monday,
 * due again on Thursday, and still Thursday whether one opens the
 * application on Saturday or not.
 *
 * Walked day by day rather than computed from whole weeks. The arithmetic
 * version is four lines and wrong at both ends, and nobody ever remembers
 * which end.
 */
export function workingDaysSince(last: string, now = Date.now()): number | null {
  const start = new Date(`${last.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(start.getTime())) return null
  const today = new Date(now)
  today.setHours(12, 0, 0, 0)
  if (start >= today) return 0

  let n = 0
  const d = new Date(start)
  while (d < today) {
    d.setDate(d.getDate() + 1)
    const jour = d.getDay()
    if (jour !== 0 && jour !== 6) n++
  }
  return n
}

/** How a cadence counts its days. */
export const CADENCE_UNITS = ['calendar', 'working'] as const
export type CadenceUnit = (typeof CADENCE_UNITS)[number]

/**
 * Whether the review is due.
 *
 * A vault that has never been reviewed is due: the first review is the one
 * that matters most, and waiting a week to suggest it wastes that week.
 *
 * `working` exists because a cadence that is not a multiple of seven walks
 * across the week: reviewed on Monday with a cadence of three, the next one
 * falls on Thursday, then Sunday, then Wednesday — and a reminder waiting on
 * a Sunday is a reminder one meets on Monday already a day late. Counting
 * working days pins it to the week instead.
 */
export function reviewDue(
  last: string,
  cadence = 7,
  now = Date.now(),
  unit: CadenceUnit = 'calendar',
): boolean {
  if (!last) return true
  const dayCount = unit === 'working' ? workingDaysSince(last, now) : daysSince(last, now)
  return dayCount === null || dayCount >= cadence
}

/**
 * Captures left untriaged for too long.
 *
 * **Capture itself is never refused**, and that is a deliberate exception to
 * ADR-0014's « the model refuses ». Blocking the fastest path to writing
 * something down is how one loses the idea — and an idea lost costs more than
 * an inbox that is three items too long. The pressure therefore comes
 * afterwards: a capture that has not been triaged is a signal that worsens,
 * not a file that sleeps.
 */
export function languishingCaptures(
  entities: Entity[],
  dayCount = 3,
  now = Date.now(),
): Entity[] {
  const limite = now - dayCount * JOUR
  return entities
    .filter(isCapture)
    .filter((e) => Date.parse(`${e.created.slice(0, 10)}T12:00:00`) < limite)
    .sort((a, b) => a.created.localeCompare(b.created))
}

/** Actions open so long they are probably not actions any more. */
export function stalledActions(
  entities: Entity[],
  dayCount = 90,
  now = Date.now(),
): Action[] {
  const limite = now - dayCount * JOUR
  return entities
    .filter(isAction)
    .filter((a) => a.status === 'a-faire' || a.status === 'en-cours')
    .filter((a) => Date.parse(a.created) < limite)
    .sort((a, b) => a.created.localeCompare(b.created))
}
