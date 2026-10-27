/**
 * Indicators. Pure functions over a snapshot of the vault: no dependency on
 * Tauri, the file system or SQLite — so testable in isolation.
 *
 * Three of them measure the original problem head-on (scatter):
 * `actionsSansEcheance`, `projetsDormants` and `notesOrphelines`.
 */
import {
  isActionnable,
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

const days = (depuis: string, maintenant: number): number =>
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

export function avancementParProjet(entities: Entity[]): Avancement[] {
  const actions = entities.filter(isAction)
  return entities.filter(isProject).map((project) => {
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
export const actionsSansEcheance = (entities: Entity[]): Action[] =>
  entities.filter(isAction).filter((a) => isActionOpen(a) && !a.due)

/** Open actions whose due date has passed. */
export const actionsEnRetard = (entities: Entity[], maintenant = Date.now()): Action[] =>
  entities
    .filter(isAction)
    .filter((a) => isActionOpen(a) && !!a.due && Date.parse(a.due) < maintenant)

/** Mean age of open actions, in days. `null` when there are none. */
export function ageMoyenActionsOuvertes(
  entities: Entity[],
  maintenant = Date.now(),
): number | null {
  const ouvertes = entities.filter(isAction).filter(isActionOpen)
  if (!ouvertes.length) return null
  const total = ouvertes.reduce((somme, a) => somme + days(a.created, maintenant), 0)
  return Math.round(total / ouvertes.length)
}

/**
 * Active projects with no activity for `seuilJours` — the sleeping subjects.
 * A project's activity means its own modification or that of anything attached
 * to it.
 */
export function projetsDormants(
  entities: Entity[],
  seuilJours = 30,
  maintenant = Date.now(),
): { project: Project; days: number }[] {
  const rattache = (e: Entity): string | undefined =>
    isAction(e) || isNote(e) || isDecision(e)
      ? e.project
      : isMeeting(e)
        ? e.projects[0]
        : undefined

  return entities
    .filter(isProject)
    .filter((p) => p.status === 'actif')
    .map((project) => {
      const liees = entities.filter((e) => rattache(e) === project.id)
      const dernier = Math.max(
        Date.parse(project.modified),
        ...liees.map((e) => Date.parse(e.modified)),
      )
      return { project, days: Math.floor((maintenant - dernier) / JOUR) }
    })
    .filter((p) => p.days >= seuilJours)
    .sort((a, b) => b.days - a.days)
}

/** Notes attached to no project: a direct measure of the catch-all. */
export const notesOrphelines = (entities: Entity[]): Entity[] =>
  entities.filter(isNote).filter((n) => !n.project && n.links.length === 0)

export interface Hebdo {
  /** Monday of the week, `YYYY-MM-DD`. */
  week: string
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
export function flux(entities: Entity[], weeks = 12, maintenant = Date.now()): Hebdo[] {
  const seaux = new Map<string, Hebdo>()
  for (let i = weeks - 1; i >= 0; i--) {
    const s = lundi(semainesAvant(maintenant, i))
    seaux.set(s, { week: s, ouvertes: 0, fermees: 0, reunions: 0 })
  }
  const dans = (iso: string): Hebdo | undefined => seaux.get(lundi(Date.parse(iso)))

  for (const e of entities) {
    if (isAction(e)) {
      // `dans()` n'est appelée qu'une fois par relevé : l'écrire deux fois
      // dans un `&&` la faisait chercher le seau deux fois pour rien.
      const ouverte = dans(e.created)
      if (ouverte) ouverte.ouvertes++
      if (e.status === 'fait') {
        const fermee = dans(e.modified)
        if (fermee) fermee.fermees++
      }
    } else if (isMeeting(e)) {
      const reunion = dans(e.date)
      if (reunion) reunion.reunions++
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
  /** What can be started now: the answer, where the others are counts. */
  actionsActionnables: number
  /** Open, but blocked on someone else. */
  actionsEnAttente: number
}

/**
 * Actions you can actually start, right now.
 *
 * Three conditions, and the third is the one that matters: the action must
 * belong to a **live** project. An action attached to a paused project is not
 * actionable however willing one feels, and counting it is what turns a list
 * into noise. An action attached to nothing stays in — it is loose, not
 * blocked.
 */
export function actionsActionnables(entities: Entity[]): Action[] {
  const dormants = new Set(
    entities
      .filter(isProject)
      .filter((p) => p.status !== 'actif')
      .map((p) => p.id),
  )
  return entities
    .filter(isAction)
    .filter(isActionnable)
    .filter((a) => !a.project || !dormants.has(a.project))
}

/** Open actions blocked on someone else, grouped by who. */
export function enAttente(entities: Entity[]): { qui: string; actions: Action[] }[] {
  const par = new Map<string, Action[]>()
  for (const a of entities.filter(isAction)) {
    if (a.status !== 'en-attente') continue
    const qui = a.attendDe?.trim() || ''
    par.set(qui, [...(par.get(qui) ?? []), a])
  }
  return (
    [...par]
      .map(([qui, actions]) => ({ qui, actions }))
      // Qui bloque le plus d'abord ; « personne nommée » en dernier.
      .sort(
        (x, y) =>
          Number(!x.qui) - Number(!y.qui) ||
          y.actions.length - x.actions.length ||
          x.qui.localeCompare(y.qui, 'fr'),
      )
  )
}

export function tableau(
  entities: Entity[],
  maintenant = Date.now(),
  seuilDormant = 30,
): Tableau {
  return {
    projetsActifs: entities.filter(isProject).filter((p) => p.status === 'actif').length,
    actionsOuvertes: entities.filter(isAction).filter(isActionOpen).length,
    actionsSansEcheance: actionsSansEcheance(entities).length,
    actionsEnRetard: actionsEnRetard(entities, maintenant).length,
    ageMoyenActionsOuvertes: ageMoyenActionsOuvertes(entities, maintenant),
    projetsDormants: projetsDormants(entities, seuilDormant, maintenant).length,
    notesOrphelines: notesOrphelines(entities).length,
    decisions: entities.filter(isDecision).length,
    actionsActionnables: actionsActionnables(entities).length,
    actionsEnAttente: entities.filter(isAction).filter((a) => a.status === 'en-attente')
      .length,
  }
}
