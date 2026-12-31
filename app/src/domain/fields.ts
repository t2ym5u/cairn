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
  /** The values handed to the note's code cells: free name/value rows. */
  | 'variables'
  /** Labelled addresses and paths — see `bookmarks.ts`. */
  | 'liens'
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
  { key: 'bookmarks', label: 'field.bookmarks', controle: 'liens' },
  { key: 'created', label: 'field.created', controle: 'date' },
  { key: 'modified', label: 'field.modified', controle: 'lecture' },
  // Last, and on every type: a code cell reads the note it sits in, whatever
  // that note is. Rarely filled, so it closes the list rather than opening it.
  { key: 'variables', label: 'field.variables', controle: 'variables' },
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
    { key: 'doneWhen', label: 'field.doneWhen', controle: 'texte' },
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
    { key: 'requestedBy', label: 'field.requestedBy', controle: 'texte' },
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

/* ------------------------------------------------------- what a note lacks */

/**
 * The fields that define each type: what a note of that type is **for**.
 *
 * An action without a due date or a topic, a meeting without its date or its
 * participants: the indicators count them, the review lists them, but the
 * note itself used to say nothing — an empty field simply was not there. These
 * fields head the properties, and an empty one stays in sight as a place to
 * fill (seen at Anytype, ADR-0016). A note and a person define nothing beyond
 * their title.
 */
const STRUCTURAL: Record<EntityType, readonly string[]> = {
  projet: ['status', 'start', 'due', 'doneWhen'],
  action: ['status', 'project', 'due', 'attendDe'],
  reunion: ['date', 'participants', 'projects'],
  decision: ['date', 'project', 'choice'],
  note: [],
  personne: [],
}

const OPEN_ACTION = new Set(['a-faire', 'en-cours'])

export const isEmptyValue = (v: unknown): boolean =>
  v === undefined ||
  v === null ||
  (typeof v === 'string' && !v.trim()) ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0)

/**
 * The structural fields this note is expected to fill **now**.
 *
 * Expected, not merely structural: a finished action needs no due date, an
 * action waits on someone only while it is `en-attente`, and a project owes a
 * due date only while it is active. Saying otherwise would flag notes that
 * lack nothing — and a signal that cries wolf stops being read.
 */
export function expectedFields(
  e: { type: EntityType } & Record<string, unknown>,
): string[] {
  return STRUCTURAL[e.type].filter((key) => {
    if (e.type === 'action' && key === 'due') return OPEN_ACTION.has(String(e.status))
    if (e.type === 'action' && key === 'attendDe') return e.status === 'en-attente'
    if (e.type === 'projet' && (key === 'due' || key === 'doneWhen'))
      return e.status === 'actif'
    return true
  })
}

/** The expected fields left empty: what this note lacks, in display order. */
export const missingFields = (
  e: { type: EntityType } & Record<string, unknown>,
): string[] => expectedFields(e).filter((key) => isEmptyValue(e[key]))

/**
 * The properties in the order they are shown, split in two.
 *
 * Shown: the fields expected now, then any other field that holds something.
 * Folded: the other fields left empty — area, tags, variables… present on
 * every note, rarely filled, and twelve empty rows used to bury the three
 * that mattered.
 */
export function arrangeFields(e: { type: EntityType } & Record<string, unknown>): {
  shown: EditableField[]
  folded: EditableField[]
} {
  // A structural field not expected now (who a non-waiting action waits on)
  // is treated like any other: shown if filled, folded if empty.
  const expected = new Set(expectedFields(e))
  const all = editableFields(e.type)
  const head = all.filter((f) => expected.has(f.key))
  const rest = all.filter((f) => !expected.has(f.key))
  return {
    shown: [...head, ...rest.filter((f) => !isEmptyValue(e[f.key]))],
    folded: rest.filter((f) => isEmptyValue(e[f.key])),
  }
}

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

/**
 * Normalises a typed area.
 *
 * Same shape as a tag minus the `#`, which an area is never written with.
 * Normalising on the way in is what keeps `ORS` and `ors` from becoming two
 * columns in the filter — the one thing that makes a dimension useless.
 */
export const normaliseArea = (raw: string): string =>
  raw.trim().toLowerCase().replace(/\s+/g, '-')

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

/* ------------------------------------------------------------- variables */

/**
 * Values a note hands to its code cells, edited as rows.
 *
 * Same shape of operations as the milestones, and for the same reason: a
 * nested structure has no single control, so the interface composes two
 * inputs per row and the list operations live here, where they are testable
 * without a DOM.
 *
 * Until now these were the one field of the model that no control covered.
 * The vault-wide ones had their panel in the settings; a note's own could
 * only be written by opening the file in another editor and typing the YAML
 * by hand — on a product whose bet is that the structure is the tool's job.
 */
export type Variables = Record<string, unknown>

/**
 * A name one cannot write in the code is a trap.
 *
 * The same rule already guarded the vault-wide variables. `vars['mon-nom']`
 * would work, but nobody reads a cell that way, and a name that only works
 * one way out of two is a name that will be got wrong.
 */
export const VARIABLE_NAME = /^[A-Za-z_$][\w$]*$/

/** Adds a row under a free name — never silently over an existing one. */
export function addVariable(v: Variables, base = 'variable'): Variables {
  let name = base
  let n = 2
  while (name in v) name = `${base}${n++}`
  return { ...v, [name]: '' }
}

/**
 * Renames a row, or returns the variables untouched.
 *
 * Refused on an invalid name, and refused on a name already taken: a rename
 * that overwrites its neighbour would lose a value without saying so.
 * Rebuilt in order, so the row being renamed does not jump.
 */
export function renameVariable(v: Variables, from: string, to: string): Variables {
  const clean = to.trim()
  if (!(from in v) || clean === from) return v
  if (!VARIABLE_NAME.test(clean) || clean in v) return v
  const next: Variables = {}
  for (const [k, val] of Object.entries(v)) next[k === from ? clean : k] = val
  return next
}

/** Sets a row's value. An unknown name writes nothing. */
export const setVariable = (v: Variables, name: string, value: unknown): Variables =>
  name in v ? { ...v, [name]: value } : v

export const removeVariable = (v: Variables, name: string): Variables => {
  const { [name]: _removed, ...remainder } = v
  return remainder
}

/**
 * Reads what was typed into a value.
 *
 * Deliberately **not** a YAML parse, although the note is a YAML file: typing
 * `12:30` or `a: 1` into a one-line field would quietly produce a time or a
 * mapping, and nothing on screen would say so. Only the three unambiguous
 * cases are converted — a number, a boolean, and anything opening like JSON.
 * Everything else stays the string that was typed.
 */
export function parseVariableValue(raw: string): unknown {
  const text = raw.trim()
  if (!text) return ''
  if (text === 'true') return true
  if (text === 'false') return false
  if (/^-?\d+(?:\.\d+)?$/.test(text)) return Number(text)
  if (/^[[{"]/.test(text)) {
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  }
  return text
}

/** The other direction, for the input's value. Round-trips what the parse reads. */
export const showVariableValue = (v: unknown): string =>
  typeof v === 'string' ? v : v === undefined ? '' : JSON.stringify(v)
