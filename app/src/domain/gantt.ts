/**
 * Diagramme de Gantt : projects en barres, actions en sous-lignes.
 *
 * Un Gantt exige un **début** et une fin. Les entités n'en portaient qu'une
 * (`echeance`) : prendre `cree` comme début donnerait des barres fausses — la
 * date de création d'une note n'est pas le début des travaux. D'où le champ
 * `debut`, et le traitement explicite de son absence.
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
  entite: Project | Action
  /** 0 pour un projet, 1 pour une action rattachée. */
  niveau: 0 | 1
  /**
   * Index du premier jour couvert, dans la fenêtre.
   * `null` quand l'entité n'a pas de début : elle se rend alors en jalon.
   */
  debutIndex: number | null
  /** Index du dernier jour couvert, inclus. */
  finIndex: number
  /** Vrai si l'entité commence avant la fenêtre, ou finit après. */
  deborde: { avant: boolean; apres: boolean }
  milestones: { title: string; index: number; reached: boolean }[]
  /** Avancement d'un projet, `null` s'il n'a aucune action. */
  avancement: number | null
  termine: boolean
}

export interface Gantt {
  start: string
  nbJours: number
  lignes: LigneGantt[]
}

const jour = (iso: string | undefined): string | null =>
  iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null

/** Nombre de jours entre deux dates, en jours calendaires. */
function ecart(depuis: string, jusqu: string): number {
  const a = new Date(`${depuis}T12:00:00`)
  const b = new Date(`${jusqu}T12:00:00`)
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

/**
 * Positionne une entité dans la fenêtre.
 *
 * Rend `null` si elle n'y apparaît pas du tout — ni début, ni fin, ni
 * chevauchement.
 */
function positionner(
  start: string | null,
  fin: string | null,
  fenetre: string,
  nbJours: number,
): Pick<LigneGantt, 'debutIndex' | 'finIndex' | 'deborde'> | null {
  // Sans aucune date, rien à placer.
  if (!start && !fin) return null

  const dernier = nbJours - 1

  if (!start) {
    const i = ecart(fenetre, fin!)
    if (i < 0 || i > dernier) return null
    return { debutIndex: null, finIndex: i, deborde: { avant: false, apres: false } }
  }

  const brutDebut = ecart(fenetre, start)
  const brutFin = fin ? ecart(fenetre, fin) : brutDebut
  // Entièrement hors fenêtre, d'un côté ou de l'autre.
  if (brutFin < 0 || brutDebut > dernier) return null

  return {
    debutIndex: Math.max(0, brutDebut),
    finIndex: Math.min(dernier, Math.max(brutFin, brutDebut)),
    deborde: { avant: brutDebut < 0, apres: brutFin > dernier },
  }
}

export interface OptionsGantt {
  /** Inclure les projects terminés et abandonnés. */
  tout?: boolean
}

/**
 * Construit le diagramme sur une fenêtre de jours.
 *
 * Un project sans aucune date est écarté : il n'a rien à dire sur un axe
 * temporel. Ses actions datées, elles, restent visibles sous leur projet.
 */
export function gantt(
  entites: Entity[],
  start: Date,
  nbJours: number,
  options: OptionsGantt = {},
): Gantt {
  const fenetre = jourIso(start)
  const lignes: LigneGantt[] = []

  const avancements = new Map(
    avancementParProjet(entites).map((a) => [a.project.id, a.ratio]),
  )

  const actions = entites.filter(isAction)
  const projects = entites
    .filter(isProject)
    .filter((p) => options.tout || (p.status !== 'termine' && p.status !== 'abandonne'))
    .sort((a, b) => (a.start ?? a.due ?? '').localeCompare(b.start ?? b.due ?? ''))

  const ajouterAction = (a: Action) => {
    const pos = positionner(jour(a.start), jour(a.due), fenetre, nbJours)
    if (!pos) return
    lignes.push({
      entite: a,
      niveau: 1,
      ...pos,
      milestones: [],
      avancement: null,
      termine: !isActionOpen(a),
    })
  }

  for (const project of projects) {
    const pos = positionner(jour(project.start), jour(project.due), fenetre, nbJours)
    const siennes = actions.filter((a) => a.project === project.id)

    if (pos) {
      lignes.push({
        entite: project,
        niveau: 0,
        ...pos,
        milestones: project.milestones
          .map((j) => ({ title: j.title, iso: jour(j.due), reached: j.reached }))
          .filter((j): j is { title: string; iso: string; reached: boolean } => j.iso !== null)
          .map((j) => ({ title: j.title, index: ecart(fenetre, j.iso), reached: j.reached }))
          .filter((j) => j.index >= 0 && j.index < nbJours),
        avancement: avancements.get(project.id) ?? null,
        termine: project.status === 'termine' || project.status === 'abandonne',
      })
    }
    // Les actions suivent leur projet même s'il n'est pas lui-même placé :
    // leurs dates restent une information.
    siennes.forEach(ajouterAction)
  }

  const orphelines = actions.filter((a) => !a.project || !projects.some((p) => p.id === a.project))
  orphelines.forEach(ajouterAction)

  return { start: fenetre, nbJours, lignes }
}

/** Fenêtre par défaut : le lundi d'il y a deux semaines, pour `semaines` semaines. */
export function fenetreDepuis(ancre: Date, semaines: number): { start: Date; nbJours: number } {
  const d = new Date(ancre)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return { start: decaler(d, -14), nbJours: semaines * 7 }
}
