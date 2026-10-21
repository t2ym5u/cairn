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
  type: TypeEntite
  titre: string
  cree: DateISO
  modifie: DateISO
  /** Corps Markdown, frontmatter exclu. */
  contenu: string
  /** Cibles des wikilinks `[[...]]` présents dans le contenu. */
  liens: string[]
  tags: string[]
  /**
   * Contexte de travail : `interne`, `client-acme`, `dev`…
   *
   * Une dimension, pas une frontière. Elle permet de filtrer sans perdre la
   * lecture transversale — savoir qu'on a onze actions en retard *au total*.
   * Ce qui exige une frontière réelle relève d'un coffre séparé.
   */
  contexte?: string
}

export interface Projet extends Base {
  type: 'project'
  statut: StatutProjet
  /** Début des travaux. Sans lui, le projet n'est qu'un jalon à son échéance. */
  debut?: DateISO
  echeance?: DateISO
  jalons: { titre: string; echeance?: DateISO; atteint: boolean }[]
  /** Chemin du dépôt de code associé, absolu ou commençant par `~/`. */
  depot?: string
}

export interface Action extends Base {
  type: 'action'
  statut: StatutAction
  /** Identifiant du projet de rattachement. */
  projet?: string
  debut?: DateISO
  echeance?: DateISO
  origine: OrigineAction
  /** Réunion d'où l'action est issue, si `origine === 'meeting'`. */
  reunion?: string
}

export interface Reunion extends Base {
  type: 'meeting'
  date: DateISO
  /** Identifiants de personnes. */
  participants: string[]
  projets: string[]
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
