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
  isAction,
  isProject,
  type Action,
  type Entity,
  type Project,
} from '../../../domain/types'

const JOUR = 86_400_000

/** Order matters: from what scatters most to what merely drifts. */
export const STEPS = [
  'inbox',
  'orphans',
  'sansEcheance',
  'attente',
  'dormants',
  'tropDeProjets',
] as const
export type Step = (typeof STEPS)[number]

export interface ReviewGroup {
  etape: Step
  entities: Entity[]
}

export interface ReviewContext {
  seuilDormant: number
  limiteProjets: number
  maintenant?: number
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
  const maintenant = ctx.maintenant ?? Date.now()
  const dormant = maintenant - ctx.seuilDormant * JOUR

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
    tropDeProjets: projectsBeyond(entities, ctx.limiteProjets),
  }

  return STEPS.map((etape) => ({ etape, entities: par[etape] })).filter(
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
export function daysSince(last: string, maintenant = Date.now()): number | null {
  const d = Date.parse(`${last.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(d)) return null
  const midi = new Date(maintenant)
  midi.setHours(12, 0, 0, 0)
  return Math.max(0, Math.round((midi.getTime() - d) / JOUR))
}

/**
 * Whether the review is due.
 *
 * A vault that has never been reviewed is due: the first review is the one
 * that matters most, and waiting a week to suggest it wastes that week.
 */
export function reviewDue(
  last: string,
  cadence = 7,
  maintenant = Date.now(),
): boolean {
  if (!last) return true
  const jours = daysSince(last, maintenant)
  return jours === null || jours >= cadence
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
  jours = 3,
  maintenant = Date.now(),
): Entity[] {
  const limite = maintenant - jours * JOUR
  return entities
    .filter(isCapture)
    .filter((e) => Date.parse(`${e.created.slice(0, 10)}T12:00:00`) < limite)
    .sort((a, b) => a.created.localeCompare(b.created))
}

/** Actions open so long they are probably not actions any more. */
export function stalledActions(
  entities: Entity[],
  jours = 90,
  maintenant = Date.now(),
): Action[] {
  const limite = maintenant - jours * JOUR
  return entities
    .filter(isAction)
    .filter((a) => a.status === 'a-faire' || a.status === 'en-cours')
    .filter((a) => Date.parse(a.created) < limite)
    .sort((a, b) => a.created.localeCompare(b.created))
}
