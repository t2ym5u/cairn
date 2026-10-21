/**
 * Indicators. Pure functions over a snapshot of the vault: no dependency on
 * Tauri, the file system or SQLite — so testable in isolation.
 *
 * Three of them measure the original problem head-on (scatter):
 * `actionsSansEcheance`, `projetsDormants` and `notesOrphelines`.
 */
import {
  isActionOpen,
  isAction,
  isDecision,
  isNote,
  isProject,
  isMeeting,
  type Action,
  type Entity,
  type Project,
} from './types'

const JOUR = 86_400_000

const jours = (depuis: string, maintenant: number): number =>
  Math.floor((maintenant - Date.parse(depuis)) / JOUR)

export interface Avancement {
  project: Project
  total: number
  terminees: number
  /** Between 0 and 1. `null` when the project has no actions: not measurable. */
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

/** Open actions with no due date: the most direct signal of scatter. */
export const actionsSansEcheance = (entites: Entity[]): Action[] =>
  entites.filter(isAction).filter((a) => isActionOpen(a) && !a.due)

/** Open actions whose due date has passed. */
export const actionsEnRetard = (entites: Entity[], maintenant = Date.now()): Action[] =>
  entites
    .filter(isAction)
    .filter((a) => isActionOpen(a) && !!a.due && Date.parse(a.due) < maintenant)

/** Mean age of open actions, in days. `null` when there are none. */
export function ageMoyenActionsOuvertes(entites: Entity[], maintenant = Date.now()): number | null {
  const ouvertes = entites.filter(isAction).filter(isActionOpen)
  if (!ouvertes.length) return null
  const total = ouvertes.reduce((somme, a) => somme + jours(a.created, maintenant), 0)
  return Math.round(total / ouvertes.length)
}

/**
 * Active projects with no activity for `seuilJours` — the sleeping subjects.
 * A project's activity means its own modification or that of anything attached
 * to it.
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

/** Notes attached to no project: a direct measure of the catch-all. */
export const notesOrphelines = (entites: Entity[]): Entity[] =>
  entites.filter(isNote).filter((n) => !n.project && n.links.length === 0)

export interface Hebdo {
  /** Monday of the week, `YYYY-MM-DD`. */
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
 * Steps back `n` **calendar** weeks.
 *
 * Subtracting `n * 7 * 86_400_000` drifts across a daylight-saving change and
 * makes the weekly flow skip or double a week.
 */
const semainesAvant = (ms: number, n: number): number => {
  const d = new Date(ms)
  d.setDate(d.getDate() - n * 7)
  return d.getTime()
}

/** Weekly flow over the last `semaines` weeks, oldest first. */
export function flux(entites: Entity[], semaines = 12, maintenant = Date.now()): Hebdo[] {
  const seaux = new Map<string, Hebdo>()
  for (let i = semaines - 1; i >= 0; i--) {
    const s = lundi(semainesAvant(maintenant, i))
    seaux.set(s, { semaine: s, ouvertes: 0, fermees: 0, reunions: 0 })
  }
  const dans = (iso: string): Hebdo | undefined => seaux.get(lundi(Date.parse(iso)))

  for (const e of entites) {
    if (isAction(e)) {
      dans(e.created) && dans(e.created)!.ouvertes++
      if (e.status === 'fait') dans(e.modified) && dans(e.modified)!.fermees++
    } else if (isMeeting(e)) {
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
  entites: Entity[],
  maintenant = Date.now(),
  seuilDormant = 30,
): Tableau {
  return {
    projetsActifs: entites.filter(isProject).filter((p) => p.status === 'actif').length,
    actionsOuvertes: entites.filter(isAction).filter(isActionOpen).length,
    actionsSansEcheance: actionsSansEcheance(entites).length,
    actionsEnRetard: actionsEnRetard(entites, maintenant).length,
    ageMoyenActionsOuvertes: ageMoyenActionsOuvertes(entites, maintenant),
    projetsDormants: projetsDormants(entites, seuilDormant, maintenant).length,
    notesOrphelines: notesOrphelines(entites).length,
    decisions: entites.filter(isDecision).length,
  }
}
