/**
 * Gantt chart: projects as bars, their actions as sub-rows.
 *
 * A Gantt needs a **start** as well as an end. Entities only carried the end
 * (`due`): using `created` as the start would draw false bars — the day a note
 * was created is not the day work began. Hence the `start` field, and the
 * explicit handling of its absence.
 */
import { decaler, jourIso } from './agenda'
import { avancementParProjet } from './kpi'
import {
  isActionOpen,
  isAction,
  isProject,
  type Action,
  type Entity,
  type Project,
} from './types'

export type EchelleGantt = 'jour' | 'semaine' | 'mois'

export interface LigneGantt {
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
  avancement: number | null
  finished: boolean
}

export interface Gantt {
  start: string
  nbJours: number
  rows: LigneGantt[]
}

const day = (iso: string | undefined): string | null =>
  iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null

/** Nombre de jours entre deux dates, en jours calendaires. */
function ecart(depuis: string, jusqu: string): number {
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
function positionner(
  start: string | null,
  end: string | null,
  fenetre: string,
  nbJours: number,
): Pick<LigneGantt, 'debutIndex' | 'finIndex' | 'deborde'> | null {
  // With no date at all, there is nothing to place.
  if (!start && !end) return null

  const dernier = nbJours - 1

  if (!start) {
    const i = ecart(fenetre, end!)
    if (i < 0 || i > dernier) return null
    return { debutIndex: null, finIndex: i, deborde: { before: false, after: false } }
  }

  const brutDebut = ecart(fenetre, start)
  const brutFin = end ? ecart(fenetre, end) : brutDebut
  // Entirely outside the window, on one side or the other.
  if (brutFin < 0 || brutDebut > dernier) return null

  return {
    debutIndex: Math.max(0, brutDebut),
    finIndex: Math.min(dernier, Math.max(brutFin, brutDebut)),
    deborde: { before: brutDebut < 0, after: brutFin > dernier },
  }
}

export interface OptionsGantt {
  /** Include finished and abandoned projects. */
  tout?: boolean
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
  nbJours: number,
  options: OptionsGantt = {},
): Gantt {
  const fenetre = jourIso(start)
  const rows: LigneGantt[] = []

  const avancements = new Map(
    avancementParProjet(entities).map((a) => [a.project.id, a.ratio]),
  )

  const actions = entities.filter(isAction)
  const projects = entities
    .filter(isProject)
    .filter((p) => options.tout || (p.status !== 'termine' && p.status !== 'abandonne'))
    .sort((a, b) => (a.start ?? a.due ?? '').localeCompare(b.start ?? b.due ?? ''))

  const ajouterAction = (a: Action) => {
    const pos = positionner(day(a.start), day(a.due), fenetre, nbJours)
    if (!pos) return
    rows.push({
      entity: a,
      level: 1,
      ...pos,
      milestones: [],
      avancement: null,
      finished: !isActionOpen(a),
    })
  }

  for (const project of projects) {
    const pos = positionner(day(project.start), day(project.due), fenetre, nbJours)
    const siennes = actions.filter((a) => a.project === project.id)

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
            index: ecart(fenetre, j.iso),
            reached: j.reached,
          }))
          .filter((j) => j.index >= 0 && j.index < nbJours),
        avancement: avancements.get(project.id) ?? null,
        finished: project.status === 'termine' || project.status === 'abandonne',
      })
    }
    // Actions follow their project even when the project itself has no place:
    // their own dates are still information.
    siennes.forEach(ajouterAction)
  }

  const orphelines = actions.filter(
    (a) => !a.project || !projects.some((p) => p.id === a.project),
  )
  orphelines.forEach(ajouterAction)

  return { start: fenetre, nbJours, rows }
}

/** Default window: the Monday a fortnight ago, spanning `semaines` weeks. */
export function fenetreDepuis(
  anchor: Date,
  weeks: number,
): { start: Date; nbJours: number } {
  const d = new Date(anchor)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return { start: decaler(d, -14), nbJours: weeks * 7 }
}
