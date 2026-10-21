/**
 * Entités du coffre. Chaque entité est un fichier Markdown dont le frontmatter
 * YAML porte les champs structurés (ADR-0001).
 *
 * Les noms de champs sont en français : ils sont visibles dans le frontmatter,
 * donc lus et édités directement depuis Obsidian.
 */

export const TYPES = ['projet', 'action', 'reunion', 'decision', 'note', 'personne'] as const
export type EntityType = (typeof TYPES)[number]

export type ProjectStatus = 'actif' | 'en-pause' | 'termine' | 'abandonne'
export type ActionStatus = 'a-faire' | 'en-cours' | 'fait' | 'annule'
export type ActionOrigin = 'reunion' | 'note' | 'manuel'

/** Date ISO 8601, `YYYY-MM-DD` ou horodatage complet. */
export type IsoDate = string

export interface Base {
  /** Chemin relatif dans le coffre. Sert d'identifiant stable. */
  id: string
  type: EntityType
  title: string
  created: IsoDate
  modified: IsoDate
  /** Corps Markdown, frontmatter exclu. */
  content: string
  /** Cibles des wikilinks `[[...]]` présents dans le contenu. */
  links: string[]
  tags: string[]
  /**
   * Domaine de travail : `interne`, `client-acme`, `dev`…
   *
   * Une dimension, pas une frontière : elle filtre sans perdre la lecture
   * transversale. Ce qui exige une frontière réelle relève d'un coffre séparé.
   *
   * Nommé `area` et non `context` : une décision porte déjà un `context`, au
   * sens ADR du terme, et les confondre ferait lire l'un pour l'autre.
   */
  area?: string
}

export interface Project extends Base {
  type: 'projet'
  status: ProjectStatus
  /** Début des travaux. Sans lui, le projet n'est qu'un jalon à son échéance. */
  start?: IsoDate
  due?: IsoDate
  milestones: { title: string; due?: IsoDate; reached: boolean }[]
  /** Chemin du dépôt de code associé, absolu ou commençant par `~/`. */
  repo?: string
}

export interface Action extends Base {
  type: 'action'
  status: ActionStatus
  /** Identifiant du projet de rattachement. */
  project?: string
  start?: IsoDate
  due?: IsoDate
  origin: ActionOrigin
  /** Réunion d'où l'action est issue, si `origine === 'reunion'`. */
  meeting?: string
}

export interface Meeting extends Base {
  type: 'reunion'
  date: IsoDate
  /** Identifiants de personnes. */
  participants: string[]
  projects: string[]
  /** Chemin de l'enregistrement dans le coffre, si capturé. */
  audio?: string
  /** Date à laquelle la transcription a été produite. Le texte vit dans le corps. */
  transcribedAt?: IsoDate
  summary?: string
}

/** Même structure que les ADR du dépôt : context, choice, conséquences. */
export interface Decision extends Base {
  type: 'decision'
  date: IsoDate
  project?: string
  /** Réunion où la décision a été prise, le cas échéant. */
  meeting?: string
  context: string
  choice: string
  consequences: string
}

export interface Note extends Base {
  type: 'note'
  project?: string
}

export interface Person extends Base {
  type: 'personne'
  email?: string
}

export type Entity = Project | Action | Meeting | Decision | Note | Person

export const isProject = (e: Entity): e is Project => e.type === 'projet'
export const isAction = (e: Entity): e is Action => e.type === 'action'
export const isMeeting = (e: Entity): e is Meeting => e.type === 'reunion'
export const isDecision = (e: Entity): e is Decision => e.type === 'decision'
export const isNote = (e: Entity): e is Note => e.type === 'note'

/** Une action est ouverte tant qu'elle n'est ni faite ni annulée. */
export const isActionOpen = (a: Action): boolean =>
  a.status === 'a-faire' || a.status === 'en-cours'
