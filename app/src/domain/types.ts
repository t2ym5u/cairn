/**
 * Vault entities. Each one is a Markdown file whose YAML frontmatter carries
 * the structured fields (ADR-0001).
 *
 * Field names here are English, but the frontmatter keys on disk stay French:
 * they are what the user types and what Obsidian shows. The translation lives
 * in `frontmatter.ts` (ADR-0012).
 */

export const TYPES = [
  'projet',
  'action',
  'reunion',
  'decision',
  'note',
  'personne',
] as const
export type EntityType = (typeof TYPES)[number]

export type ProjectStatus = 'actif' | 'en-pause' | 'termine' | 'abandonne'
/**
 * `en-attente` means « blocked on someone else », and it is not a nicety.
 *
 * Without it, an action you cannot start looks exactly like one you can — and
 * that is precisely how a personal system stops matching reality: the list
 * fills with things that cannot be done, one stops consulting it, and the
 * vault goes back to being the catch-all this product exists to replace.
 */
export type ActionStatus = 'a-faire' | 'en-cours' | 'en-attente' | 'fait' | 'annule'
export type ActionOrigin = 'reunion' | 'note' | 'manuel'

/** Date ISO 8601, `YYYY-MM-DD` ou timestamp complet. */
export type IsoDate = string

export interface Base {
  /** Path relative to the vault root. Doubles as the stable identifier. */
  id: string
  type: EntityType
  title: string
  created: IsoDate
  modified: IsoDate
  /** Corps Markdown, frontmatter excluded. */
  content: string
  /** Targets of the `[[...]]` wikilinks found in the body. */
  links: string[]
  tags: string[]
  /**
   * Area of work: `interne`, `client-acme`, `dev`…
   *
   * A dimension, not a boundary: it filters without losing the across-the-board
   * reading. Anything that needs a real boundary belongs in its own vault.
   *
   * Named `area` rather than `context` because a decision already carries a
   * `context` in the ADR sense, and conflating them would read one for the other.
   */
  area?: string
  /**
   * Values handed to this note's code cells, as `vars`.
   *
   * Configuration, not a hiding place: the note is a Markdown file, usually
   * under Git. A real secret belongs in the Keychain.
   */
  variables?: Record<string, unknown>
  /**
   * Labelled addresses and paths, opened by the system — `liens:` on disk.
   * See `bookmarks.ts`; `links` is taken by the wikilinks.
   */
  bookmarks?: Record<string, string>
  /**
   * Frontmatter keys Cairn knows nothing about, kept verbatim.
   *
   * The vault is not ours (ADR-0001). A note may carry fields from Obsidian,
   * from one of its plugins, or simply from the way its author works. Writing
   * a note back from its typed fields alone would drop them on the first save
   * — a silent migration, which is exactly what the vault format promises not
   * to do.
   */
  extra?: Record<string, unknown>
  /**
   * References read in their link form (`projet: ["[[refonte]]"]`): what the
   * disk held, and the value it was read as. Never written as such — it lets
   * an unchanged reference go back to disk exactly as it came. See
   * `references.ts`.
   */
  references?: Record<string, { disk: unknown; value: unknown }>
}

/** A dated step inside a project. `reached` is the only state it carries. */
export interface Milestone {
  title: string
  due?: IsoDate
  reached: boolean
}

export interface Project extends Base {
  type: 'projet'
  status: ProjectStatus
  /** When work starts. Without it a project is just a milestone at its due date. */
  start?: IsoDate
  due?: IsoDate
  milestones: Milestone[]
  /** Path to the related code repository, absolute or starting with `~/`. */
  repo?: string
  /**
   * What « finished » means for this project, written when it opens.
   *
   * Without it a project ends when one gets bored of it, or never: the
   * criterion is what lets one close it with a clear conscience.
   */
  doneWhen?: string
}

export interface Action extends Base {
  type: 'action'
  status: ActionStatus
  /** Identifier of the owning project. */
  project?: string
  start?: IsoDate
  due?: IsoDate
  origin: ActionOrigin
  /**
   * Who the action is waiting on. Free text, not a reference.
   *
   * Requiring a `personne` note would mean creating one for a call centre or
   * a supplier — the friction would push people back to `a-faire`, and the
   * state would stop meaning anything.
   */
  attendDe?: string
  /**
   * Who asked for it. Free text, like `attendDe`, for the same reason: the
   * one who asks is often a team or a client with no note of their own.
   *
   * It answers « to whom do I go when two demands collide »: the arbitration
   * belongs to whoever asked.
   */
  requestedBy?: string
  /**
   * Cadence of repetition. A settled recurring action moves to its next date
   * rather than spawning a new note — see `features/recurrence`.
   */
  recurrence?: string
  /** Meeting the action came out of, when `origin === 'reunion'`. */
  meeting?: string
}

export interface Meeting extends Base {
  type: 'reunion'
  date: IsoDate
  /** Identifiants de personnes. */
  participants: string[]
  projects: string[]
  /** Path of the recording inside the vault, if one was captured. */
  audio?: string
  /** Cadence of repetition, as on an action. */
  recurrence?: string
  /** When the transcript was produced. The text itself lives in the body. */
  transcribedAt?: IsoDate
  summary?: string
}

/** Same shape as this repository's ADRs: context, choice, consequences. */
export interface Decision extends Base {
  type: 'decision'
  date: IsoDate
  project?: string
  /** Meeting where the decision was taken, when there was one. */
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

/** An action stays open until it is either done or cancelled. */
/** Open: not settled. A waiting action is open — it is simply not yours today. */
export const isActionOpen = (a: Action): boolean =>
  a.status === 'a-faire' || a.status === 'en-cours' || a.status === 'en-attente'

/**
 * What you can actually start **now**.
 *
 * The distinction `isActionOpen` cannot make, and the one the dashboard needs:
 * « how many do I have » is a number, « what can I do » is an answer.
 */
export const isActionable = (a: Action): boolean =>
  a.status === 'a-faire' || a.status === 'en-cours'
