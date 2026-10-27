/**
 * Describes the editable fields, per entity type.
 *
 * This is what allows editing the frontmatter through typed controls instead
 * of hand-written YAML: a status becomes a closed list, a due date a date
 * picker, a project a reference to an entity that actually exists.
 *
 * **`key` is the code field, not the frontmatter key.** The patch these
 * controls emit is applied to the entity, and the translation to disk happens
 * once, in `frontmatter.ts`. `champsCouvrentLesEntites` guards the rule.
 */
import { CADENCES } from '../features/recurrence/domain/recurrence'
import type { QueryField } from '../ports'
import type { EntityType, Milestone } from './types'

export type Control =
  | 'texte'
  | 'date'
  | 'select'
  | 'tags'
  /** Reference to an entity of a given type. */
  | 'reference'
  /** Multiple references. */
  | 'references'
  /** A project's milestones: a list of { title, due, reached }. */
  | 'jalons'
  /** Displayed, not editable. */
  | 'lecture'

export interface EditableField {
  key: string
  /** Translation key — the domain names the field, the interface names it in words. */
  label: string
  controle: Control
  /** Allowed values for a `select`. */
  options?: readonly string[]
  /**
   * Translation prefix for the options, as `<prefixe>.<value>`.
   *
   * The stored value never moves — `a-faire` stays `a-faire` on disk, it is
   * the file format (ADR-0012). Only what is shown follows the language,
   * which is what kept an English interface displaying French slugs.
   */
  optionsPrefixe?: string
  /** Entity type targeted by a `reference` or `references`. */
  target?: EntityType
}

const PROJECT_STATUSES = ['actif', 'en-pause', 'termine', 'abandonne'] as const
const ACTION_STATUSES = ['a-faire', 'en-cours', 'en-attente', 'fait', 'annule'] as const
const ORIGINS = ['manuel', 'reunion', 'note'] as const

/** Fields every entity carries. `modified` is stamped on write. */
const SHARED: EditableField[] = [
  { key: 'area', label: 'field.area', controle: 'texte' },
  // The frontmatter title, distinct from the file name: moving or renaming the
  // file goes through the dedicated action, which also rewrites the links.
  { key: 'title', label: 'field.title', controle: 'texte' },
  { key: 'tags', label: 'field.tags', controle: 'tags' },
  { key: 'created', label: 'field.created', controle: 'date' },
  { key: 'modified', label: 'field.modified', controle: 'lecture' },
]

const OWN: Record<EntityType, EditableField[]> = {
  projet: [
    {
      key: 'status',
      label: 'field.status',
      controle: 'select',
      options: PROJECT_STATUSES,
      optionsPrefixe: 'statut',
    },
    { key: 'start', label: 'field.start', controle: 'date' },
    { key: 'due', label: 'field.due', controle: 'date' },
    { key: 'milestones', label: 'field.milestones', controle: 'jalons' },
    { key: 'repo', label: 'field.repo', controle: 'texte' },
  ],
  action: [
    {
      key: 'status',
      label: 'field.status',
      controle: 'select',
      options: ACTION_STATUSES,
      optionsPrefixe: 'statut',
    },
    { key: 'project', label: 'field.project', controle: 'reference', target: 'projet' },
    { key: 'start', label: 'field.start', controle: 'date' },
    { key: 'due', label: 'field.due', controle: 'date' },
    {
      key: 'origin',
      label: 'field.origin',
      controle: 'select',
      options: ORIGINS,
      optionsPrefixe: 'origine',
    },
    { key: 'attendDe', label: 'field.attendDe', controle: 'texte' },
    {
      key: 'recurrence',
      label: 'field.recurrence',
      controle: 'select',
      options: CADENCES,
      optionsPrefixe: 'recurrence',
    },
    { key: 'meeting', label: 'field.meeting', controle: 'reference', target: 'reunion' },
  ],
  reunion: [
    { key: 'date', label: 'field.date', controle: 'date' },
    {
      key: 'participants',
      label: 'field.participants',
      controle: 'references',
      target: 'personne',
    },
    {
      key: 'projects',
      label: 'field.projects',
      controle: 'references',
      target: 'projet',
    },
    { key: 'transcribedAt', label: 'field.transcribedAt', controle: 'lecture' },
    { key: 'audio', label: 'field.audio', controle: 'lecture' },
  ],
  decision: [
    { key: 'date', label: 'field.date', controle: 'date' },
    { key: 'project', label: 'field.project', controle: 'reference', target: 'projet' },
    { key: 'meeting', label: 'field.meeting', controle: 'reference', target: 'reunion' },
    { key: 'choice', label: 'field.choice', controle: 'texte' },
    { key: 'consequences', label: 'field.consequences', controle: 'texte' },
  ],
  note: [
    { key: 'project', label: 'field.project', controle: 'reference', target: 'projet' },
  ],
  personne: [{ key: 'email', label: 'field.email', controle: 'texte' }],
}

export const editableFields = (type: EntityType): EditableField[] => [
  ...OWN[type],
  ...SHARED,
]

/**
 * Fields no control knows how to edit. They stay visible read-only and are
 * changed in the Markdown editor.
 *
 * `milestones` left this set once it got a control of its own; `summary` stays
 * because it is prose, and prose belongs in the note body.
 */
export const NOT_EDITABLE = new Set(['summary'])

/* ------------------------------------------------------ query vocabulary */

/**
 * Query vocabulary → entity field.
 *
 * `QUERY_FIELDS` is what the user types in a `hub` block or a search — French, and
 * stable because it is stored inside their notes (ADR-0012). The entity's
 * fields are English. Anything reading an entity from a `QueryField` has to come
 * through here; reading `e['titre']` directly yields `undefined`, silently.
 */
export const FIELD_TO_CODE: Record<QueryField, string> = {
  type: 'type',
  titre: 'title',
  statut: 'status',
  projet: 'project',
  origine: 'origin',
  contexte: 'area',
  debut: 'start',
  echeance: 'due',
  date: 'date',
  cree: 'created',
  modifie: 'modified',
}

/** Reads an entity field named in the query vocabulary. */
export const readField = (e: unknown, champ: QueryField): unknown =>
  (e as Record<string, unknown>)[FIELD_TO_CODE[champ]]

/* ----------------------------------------------------------------- jalons */

/**
 * Milestone edits, as pure functions.
 *
 * A milestone is a nested structure, so no single control covers it: the UI
 * composes three inputs per row and the list operations live here, where they
 * can be tested without a DOM. Each returns a new array — the caller emits it
 * as a patch and never mutates the entity.
 */
export const addMilestone = (jalons: Milestone[]): Milestone[] => [
  ...jalons,
  { title: '', reached: false },
]

export const removeMilestone = (jalons: Milestone[], i: number): Milestone[] =>
  jalons.filter((_, k) => k !== i)

export const updateMilestone = (
  jalons: Milestone[],
  i: number,
  patch: Partial<Milestone>,
): Milestone[] => jalons.map((j, k) => (k === i ? { ...j, ...patch } : j))

/**
 * Orders milestones by due date, undated ones last.
 *
 * The Gantt chart already draws them in this order; keeping the stored list in
 * the same order means what one reads in the note matches what one sees.
 */
export const sortMilestones = (jalons: Milestone[]): Milestone[] =>
  [...jalons].sort((a, b) => (a.due ?? '\uffff').localeCompare(b.due ?? '\uffff'))

/**
 * Drops milestones with no title, so an added-then-abandoned row does not
 * reach the vault.
 */
export const cleanMilestones = (jalons: Milestone[]): Milestone[] =>
  jalons.filter((j) => j.title.trim())

/** Areas of work present in the vault, most frequent first. */
export function areaInventory(
  entities: { area?: string }[],
): { area: string; nombre: number }[] {
  const counts = new Map<string, number>()
  for (const e of entities) {
    const c = e.area?.trim()
    if (c) counts.set(c, (counts.get(c) ?? 0) + 1)
  }
  return [...counts]
    .map(([area, nombre]) => ({ area, nombre }))
    .sort((a, b) => b.nombre - a.nombre || a.area.localeCompare(b.area, 'fr'))
}

/** Every tag in the vault with its usage count, most frequent first. */
export function tagInventory(
  entities: { tags: string[] }[],
): { tag: string; nombre: number }[] {
  const counts = new Map<string, number>()
  for (const e of entities) {
    // A tag repeated within one note counts once.
    for (const t of new Set(e.tags)) counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  return [...counts]
    .map(([tag, nombre]) => ({ tag, nombre }))
    .sort((a, b) => b.nombre - a.nombre || a.tag.localeCompare(b.tag, 'fr'))
}

/** Normalises a typed tag: lower case, spaces to hyphens, accents kept. */
export const normaliseTag = (raw: string): string =>
  raw.trim().toLowerCase().replace(/\s+/g, '-').replace(/^#+/, '')

/**
 * Applies a tag rename or merge to a list.
 * An empty target removes the tag. Duplicates created by a merge are folded.
 */
export function renameTag(tags: string[], depuis: string, vers: string): string[] {
  const target = normaliseTag(vers)
  const output = tags.flatMap((t) => (t === depuis ? (target ? [target] : []) : [t]))
  return [...new Set(output)]
}
