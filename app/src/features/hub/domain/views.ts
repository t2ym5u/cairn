/**
 * Layouts a `hub` block can draw, beyond a table.
 *
 * All of them take the entities the block's query returned and arrange them —
 * they never query anything themselves. That separation is what lets a note
 * hold a calendar of *its own subject* rather than a global view the reader
 * has to filter again.
 */
import { decaler, jourIso } from '../../../domain/agenda'
import { isAction, isMeeting, isProject, type Entity } from '../../../domain/types'

/* ------------------------------------------------------------ calendrier */

/**
 * The date an entity sits on, in a calendar.
 *
 * One date per entity, deliberately: a project with a start *and* a due date
 * would otherwise appear twice, and a calendar square showing the same project
 * twice tells the reader nothing. The Gantt view is what shows a span.
 */
export function dateCalendaire(e: Entity): string | undefined {
  if (isAction(e) || isProject(e)) return e.due?.slice(0, 10)
  if (isMeeting(e) || e.type === 'decision') {
    return (e as { date?: string }).date?.slice(0, 10)
  }
  return undefined
}

export interface JourGrille {
  /** `YYYY-MM-DD`. */
  date: string
  /** Whether the day belongs to the anchor's month, or pads the grid. */
  horsMois: boolean
  entities: Entity[]
}

/**
 * The month grid containing `anchor`, Monday first.
 *
 * Always whole weeks, so the grid is rectangular: a month starting on a
 * Saturday would otherwise leave a ragged first row.
 */
export function grille(entities: Entity[], anchor: Date): JourGrille[] {
  const premier = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  // `getDay()` counts from Sunday; we count from Monday.
  const depuis = decaler(premier, -((premier.getDay() + 6) % 7))

  const dernier = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
  const jusqu = decaler(dernier, 6 - ((dernier.getDay() + 6) % 7))

  const nbJours = Math.round((jusqu.getTime() - depuis.getTime()) / 86_400_000) + 1

  const par = new Map<string, Entity[]>()
  for (const e of entities) {
    const d = dateCalendaire(e)
    if (d) par.set(d, [...(par.get(d) ?? []), e])
  }

  return Array.from({ length: nbJours }, (_, i) => {
    const jour = decaler(depuis, i)
    const date = jourIso(jour)
    return {
      date,
      horsMois: jour.getMonth() !== anchor.getMonth(),
      entities: (par.get(date) ?? []).sort((a, b) =>
        a.title.localeCompare(b.title, 'fr'),
      ),
    }
  })
}

/* --------------------------------------------------------------- colonnes */

export interface Colonne {
  /** The field value, or `''` for the entities that have none. */
  valeur: string
  entities: Entity[]
}

/**
 * Groups entities into columns by one field.
 *
 * `ordre` fixes the column order — a status board where « fait » drifts left
 * of « à faire » because the alphabet says so is worse than no board. Values
 * outside `ordre` follow, alphabetically; the entities with no value come
 * last, in a column of their own rather than silently dropped.
 */
export function colonnes(
  entities: Entity[],
  champ: string,
  ordre: readonly string[] = [],
): Colonne[] {
  const par = new Map<string, Entity[]>()
  for (const e of entities) {
    const brut = (e as unknown as Record<string, unknown>)[champ]
    const valeur = brut === undefined || brut === null ? '' : String(brut)
    par.set(valeur, [...(par.get(valeur) ?? []), e])
  }

  const rang = (v: string) => {
    if (v === '') return Number.MAX_SAFE_INTEGER
    const i = ordre.indexOf(v)
    return i >= 0 ? i : ordre.length
  }

  return [...par]
    .map(([valeur, liste]) => ({
      valeur,
      entities: liste.sort((a, b) => a.title.localeCompare(b.title, 'fr')),
    }))
    .sort(
      (a, b) =>
        rang(a.valeur) - rang(b.valeur) || a.valeur.localeCompare(b.valeur, 'fr'),
    )
}

/* ------------------------------------------------------------ chronologie */

export interface Moment {
  /** `YYYY-MM`. */
  mois: string
  entities: Entity[]
}

/**
 * Groups entities by month, most recent first.
 *
 * Anything with no calendar date is left out: a timeline entry with no date
 * has no place on a timeline, and showing it at the end would suggest one.
 */
export function chronologie(entities: Entity[]): Moment[] {
  const par = new Map<string, Entity[]>()
  for (const e of entities) {
    const d = dateCalendaire(e)
    if (!d) continue
    const mois = d.slice(0, 7)
    par.set(mois, [...(par.get(mois) ?? []), e])
  }
  return [...par]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([mois, liste]) => ({
      mois,
      entities: liste.sort(
        (a, b) => (dateCalendaire(b) ?? '').localeCompare(dateCalendaire(a) ?? ''),
      ),
    }))
}
