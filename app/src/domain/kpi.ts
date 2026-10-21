/**
 * Indicateurs. Fonctions pures sur un instantané du coffre : aucune dépendance
 * à Tauri, au système de fichiers ni à SQLite — donc testables isolément.
 *
 * Trois d'entre eux mesurent directement le problème d'origin (l'éparpillement) :
 * `actionsSansEcheance`, `projetsDormants` et `notesOrphelines`.
 */
import {
  actionOuverte,
  estAction,
  estDecision,
  estNote,
  estProjet,
  estReunion,
  type Action,
  type Entite,
  type Projet,
} from './types'

const JOUR = 86_400_000

const jours = (depuis: string, maintenant: number): number =>
  Math.floor((maintenant - Date.parse(depuis)) / JOUR)

export interface Avancement {
  projet: Projet
  total: number
  terminees: number
  /** Entre 0 et 1. `null` si le projet n'a aucune action : non mesurable. */
  ratio: number | null
  jalonsAtteints: number
  jalonsTotal: number
}

export function avancementParProjet(entites: Entity[]): Avancement[] {
  const actions = entites.filter(isAction)
  return entites.filter(isProject).map((project) => {
    const siennes = actions.filter((a) => a.project === project.id)
    const terminees = siennes.filter((a) => a.status === 'fait').length
    return {
      project,
      total: siennes.length,
      terminees,
      ratio: siennes.length ? terminees / siennes.length : null,
      jalonsAtteints: project.milestones.filter((j) => j.reached).length,
      jalonsTotal: project.milestones.length,
    }
  })
}

/** Actions ouvertes sans échéance : le signal le plus direct d'éparpillement. */
export const actionsSansEcheance = (entites: Entite[]): Action[] =>
  entites.filter(estAction).filter((a) => actionOuverte(a) && !a.echeance)

/** Actions ouvertes dont l'échéance est dépassée. */
export const actionsEnRetard = (entites: Entity[], maintenant = Date.now()): Action[] =>
  entites
    .filter(isAction)
    .filter((a) => isActionOpen(a) && !!a.due && Date.parse(a.due) < maintenant)

/** Âge moyen, en jours, des actions ouvertes. `null` s'il n'y en a aucune. */
export function ageMoyenActionsOuvertes(entites: Entity[], maintenant = Date.now()): number | null {
  const ouvertes = entites.filter(isAction).filter(isActionOpen)
  if (!ouvertes.length) return null
  const total = ouvertes.reduce((somme, a) => somme + jours(a.created, maintenant), 0)
  return Math.round(total / ouvertes.length)
}

/**
 * Projets actifs sans aucune activité depuis `seuilJours` — les sujets qui dorment.
 * L'activité d'un project, c'est sa propre modification ou celle de tout ce qui
 * s'y rattache.
 */
export function projetsDormants(
  entites: Entity[],
  seuilJours = 30,
  maintenant = Date.now(),
): { project: Project; jours: number }[] {
  const rattache = (e: Entity): string | undefined =>
    isAction(e) || isNote(e) || isDecision(e)
      ? e.project
      : isMeeting(e)
        ? e.projects[0]
        : undefined

  return entites
    .filter(isProject)
    .filter((p) => p.status === 'actif')
    .map((project) => {
      const liees = entites.filter((e) => rattache(e) === project.id)
      const dernier = Math.max(
        Date.parse(project.modified),
        ...liees.map((e) => Date.parse(e.modified)),
      )
      return { project, jours: Math.floor((maintenant - dernier) / JOUR) }
    })
    .filter((p) => p.jours >= seuilJours)
    .sort((a, b) => b.jours - a.jours)
}

/** Notes rattachées à aucun project : mesure directe du fourre-tout. */
export const notesOrphelines = (entites: Entity[]): Entity[] =>
  entites.filter(isNote).filter((n) => !n.project && n.links.length === 0)

export interface Hebdo {
  /** Lundi de la semaine, `YYYY-MM-DD`. */
  semaine: string
  ouvertes: number
  fermees: number
  reunions: number
}

const lundi = (ms: number): string => {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

/**
 * Recule de `n` semaines **calendaires**.
 *
 * Une soustraction de `n * 7 * 86_400_000` dérape au changement d'heure et fait
 * sauter ou doubler une semaine dans le flux.
 */
const semainesAvant = (ms: number, n: number): number => {
  const d = new Date(ms)
  d.setDate(d.getDate() - n * 7)
  return d.getTime()
}

/** Flux hebdomadaire sur les `semaines` dernières semaines, de la plus ancienne à la plus récente. */
export function flux(entites: Entite[], semaines = 12, maintenant = Date.now()): Hebdo[] {
  const seaux = new Map<string, Hebdo>()
  for (let i = semaines - 1; i >= 0; i--) {
    const s = lundi(semainesAvant(maintenant, i))
    seaux.set(s, { semaine: s, ouvertes: 0, fermees: 0, reunions: 0 })
  }
  const dans = (iso: string): Hebdo | undefined => seaux.get(lundi(Date.parse(iso)))

  for (const e of entites) {
    if (estAction(e)) {
      dans(e.cree) && dans(e.cree)!.ouvertes++
      if (e.statut === 'fait') dans(e.modifie) && dans(e.modifie)!.fermees++
    } else if (estReunion(e)) {
      dans(e.date) && dans(e.date)!.reunions++
    }
  }
  return [...seaux.values()]
}

export interface Tableau {
  projetsActifs: number
  actionsOuvertes: number
  actionsSansEcheance: number
  actionsEnRetard: number
  ageMoyenActionsOuvertes: number | null
  projetsDormants: number
  notesOrphelines: number
  decisions: number
}

export function tableau(
  entites: Entite[],
  maintenant = Date.now(),
  seuilDormant = 30,
): Tableau {
  return {
    projetsActifs: entites.filter(estProjet).filter((p) => p.statut === 'actif').length,
    actionsOuvertes: entites.filter(isAction).filter(isActionOpen).length,
    actionsSansEcheance: actionsSansEcheance(entites).length,
    actionsEnRetard: actionsEnRetard(entites, maintenant).length,
    ageMoyenActionsOuvertes: ageMoyenActionsOuvertes(entites, maintenant),
    projetsDormants: projetsDormants(entites, seuilDormant, maintenant).length,
    notesOrphelines: notesOrphelines(entites).length,
    decisions: entites.filter(isDecision).length,
  }
}
