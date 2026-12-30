/**
 * One gesture over many notes: attach them to a subject, give them a due date.
 *
 * Written for the hour after an import. A converted vault arrives with
 * hundreds of notes attached to nothing and actions with no date, and taking
 * them one at a time — open, unfold the properties, pick, close — is two
 * hundred round trips. Nobody makes them; the counters on the dashboard stay
 * red, and the tool is judged on that.
 *
 * The rules are the ones the properties already apply, note by note:
 *
 * - **a subject** goes in `project` on an action, a decision or a note, and is
 *   *added* to a meeting's `projects` — a meeting may concern several, and
 *   replacing the list would drop the others without a word ;
 * - **a due date** exists on actions and subjects only ;
 * - a note the field does not apply to is **skipped and counted**, never
 *   coerced: a person has no subject, and pretending otherwise would write a
 *   key nothing reads.
 *
 * Each change keeps what was there before, so the whole gesture can be undone
 * from the log — and undone only where nobody has changed the field since.
 */
import type { EmptyField } from '../ports'
import { TEMPLATES_FOLDER } from './templates'
import type { Entity, EntityType } from './types'

export type BulkField = 'project' | 'due'

/**
 * The kinds of note each field exists on.
 *
 * Shared with the index's `sans:` criterion: « without a subject » means
 * « could carry one and does not » — a person is not unattached, it has no
 * attachment to make.
 */
export const CARRIERS: Record<BulkField, readonly EntityType[]> = {
  project: ['action', 'decision', 'note', 'reunion'],
  due: ['action', 'projet'],
}

/** What a field held on one note, as it is stored: a meeting's list, or text. */
export type FieldValue = string | string[] | null

export interface Change {
  id: string
  before: FieldValue
  after: FieldValue
}

/** Under `_modeles/`: a mould for notes, not one of them. */
export const isTemplate = (id: string): boolean => id.startsWith(`${TEMPLATES_FOLDER}/`)

/**
 * Whether the gesture may set this field on this note.
 *
 * A template is left out whatever its type. Its frontmatter is copied into
 * every note created from it: attaching the « meeting minutes » template to a
 * subject along with the notes around it would attach every future meeting
 * to that subject. It showed up in « without a subject » on the first try.
 */
export const applies = (e: Entity, field: BulkField): boolean =>
  CARRIERS[field].includes(e.type) && !isTemplate(e.id)

/** The value the field holds on this note, or `null` when it holds none. */
export function fieldValue(e: Entity, field: BulkField): FieldValue {
  if (field === 'project' && e.type === 'reunion') return [...e.projects]
  const v = (e as unknown as Record<string, unknown>)[field]
  return typeof v === 'string' && v ? v : null
}

/** The query word for each field, as typed in a block: `sans: projet`. */
const BY_QUERY: Record<EmptyField, BulkField> = { projet: 'project', echeance: 'due' }

/**
 * Whether a note could carry the field and does not — the `sans:` criterion.
 *
 * Written once here for the in-memory index; the SQLite one says the same in
 * SQL, and the tests hold both to it.
 */
export function lacks(e: Entity, field: EmptyField): boolean {
  const f = BY_QUERY[field]
  if (!applies(e, f)) return false
  const v = fieldValue(e, f)
  return v === null || v.length === 0
}

/** Puts a stored value back on the note. */
function withValue(e: Entity, field: BulkField, v: FieldValue): Entity {
  if (field === 'project' && e.type === 'reunion') {
    return { ...e, projects: Array.isArray(v) ? v : [] }
  }
  return { ...e, [field]: typeof v === 'string' && v ? v : undefined } as Entity
}

/**
 * What the gesture makes of one note's field.
 *
 * An empty `value` takes the field off: detaching from a subject, clearing a
 * date. On a meeting, detaching empties the list — the gesture says « attached
 * to nothing », and the change keeps the list for an undo.
 */
function next(e: Entity, field: BulkField, value: string): FieldValue {
  const v = value.trim()
  if (field === 'project' && e.type === 'reunion') {
    if (!v) return []
    return e.projects.includes(v) ? [...e.projects] : [...e.projects, v]
  }
  return v || null
}

const same = (a: FieldValue, b: FieldValue): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

export interface Plan {
  /** The notes to write, already changed. */
  written: Entity[]
  changes: Change[]
  /** Notes this field does not exist on. */
  skipped: Entity[]
  /** Notes that already held the value: nothing to write. */
  unchanged: Entity[]
}

/**
 * Plans the gesture over a selection. Nothing is written here.
 *
 * Unchanged notes are kept apart from skipped ones: « 12 already were » is
 * reassurance, « 12 cannot carry a subject » is information.
 */
export function plan(entities: Entity[], field: BulkField, value: string): Plan {
  const out: Plan = { written: [], changes: [], skipped: [], unchanged: [] }
  for (const e of entities) {
    if (!applies(e, field)) {
      out.skipped.push(e)
      continue
    }
    const before = fieldValue(e, field)
    const after = next(e, field, value)
    if (same(before, after)) {
      out.unchanged.push(e)
      continue
    }
    out.written.push(withValue(e, field, after))
    out.changes.push({ id: e.id, before, after })
  }
  return out
}

/**
 * Undoes one change, or returns `null`.
 *
 * `null` when the note no longer holds what the gesture wrote: it has been
 * edited since, and putting the old value back would undo that edit too — an
 * undo that destroys newer work is worse than no undo.
 */
export function revert(e: Entity, field: BulkField, change: Change): Entity | null {
  if (!same(fieldValue(e, field), change.after)) return null
  return withValue(e, field, change.before)
}
