import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import { readBookmarks } from './bookmarks'
import {
  REFERENCE_FIELDS,
  readReference,
  restoreReferences,
  type ReadReference,
} from './references'
import { TYPES, type Entity, type EntityType } from './types'

/**
 * The boundary between disk and code.
 *
 * **The vault speaks French, the code speaks English.** Frontmatter keys are
 * what the user types and what Obsidian displays: translating them would break
 * every existing note and the compatibility promised by ADR-0001.
 *
 * All of the translation lives in this file. A field added elsewhere with no
 * entry here would be written in English into the vault.
 */

const DELIMITER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/
const WIKILINK = /\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g

/** Code field → frontmatter key. Anything absent keeps its own name. */
const TO_DISK: Record<string, string> = {
  title: 'titre',
  created: 'cree',
  modified: 'modifie',
  // The area of work, distinct from a decision's `contexte`.
  area: 'domaine',
  status: 'statut',
  start: 'debut',
  due: 'echeance',
  milestones: 'jalons',
  repo: 'depot',
  doneWhen: 'critereDeFin',
  project: 'projet',
  projects: 'projets',
  origin: 'origine',
  meeting: 'reunion',
  transcribedAt: 'transcrit',
  attendDe: 'attendDe',
  requestedBy: 'demandePar',
  recurrence: 'recurrence',
  summary: 'compteRendu',
  context: 'contexte',
  choice: 'choix',
  bookmarks: 'liens',
}

const TO_CODE: Record<string, string> = Object.fromEntries(
  Object.entries(TO_DISK).map(([code, disk]) => [disk, code]),
)

/** A milestone's keys; it has a nested vocabulary of its own. */
const MILESTONE_TO_DISK: Record<string, string> = {
  title: 'titre',
  due: 'echeance',
  reached: 'atteint',
}
const MILESTONE_TO_CODE: Record<string, string> = Object.fromEntries(
  Object.entries(MILESTONE_TO_DISK).map(([code, disk]) => [disk, code]),
)

const translate = (
  o: unknown,
  table: Record<string, string>,
): Record<string, unknown> => {
  if (typeof o !== 'object' || o === null) return {}
  return Object.fromEntries(
    Object.entries(o as Record<string, unknown>).map(([key, v]) => [
      table[key] ?? key,
      v,
    ]),
  )
}

/** Extracts wikilink targets: `[[target]]`, `[[target|alias]]`, `[[target#anchor]]`. */
export function extractLinks(markdown: string): string[] {
  const seen = new Set<string>()
  for (const m of markdown.matchAll(WIKILINK)) {
    const target = m[1].trim()
    if (target) seen.add(target)
  }
  return [...seen]
}

export interface SplitFile {
  data: Record<string, unknown>
  content: string
}

/** Splits YAML frontmatter from the Markdown body. A file without any is valid. */
export function split(raw: string): SplitFile {
  const m = raw.match(DELIMITER)
  if (!m) return { data: {}, content: raw }
  const data = parseYaml(m[1]) ?? {}
  return {
    data: typeof data === 'object' ? (data as Record<string, unknown>) : {},
    content: raw.slice(m[0].length),
  }
}

/**
 * Recomposes a file. An empty frontmatter is not written out.
 *
 * `undefined` means « this field is absent » and is dropped. `null` does not:
 * it is what YAML reads from `attente_de:` with nothing after it, a key its
 * author typed and left empty. Dropping it would quietly edit their note.
 */
export function recompose(data: Record<string, unknown>, content: string): string {
  const ownFields = Object.fromEntries(
    Object.entries(data).filter(([, v]) => v !== undefined),
  )
  if (Object.keys(ownFields).length === 0) return content
  return `---\n${stringifyYaml(ownFields).trimEnd()}\n---\n${content}`
}

const board = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []

const text = (v: unknown): string | undefined =>
  v === undefined || v === null ? undefined : String(v)

/**
 * Dates to fall back on when the frontmatter carries none.
 *
 * Two of them, not one: a note's birth and its last change are different
 * facts, and the file system knows both. A single instant for both is only
 * right for a note being created this second.
 */
export interface Timestamps {
  created: string
  modified: string
}

/**
 * Whether the frontmatter already states the dates.
 *
 * Read on the raw text, before parsing, because it decides whether the caller
 * needs to go and ask the file system — a question worth not asking for every
 * note of a large vault.
 */
export function carriesDates(raw: string): boolean {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  return !!m && /^(cree|modifie):/m.test(m[1])
}

/**
 * Builds a typed entity from a vault file.
 *
 * A file with no `type` field becomes a plain note: that is what allows opening
 * an existing Obsidian vault without changing anything in it.
 */
export function toEntity(id: string, raw: string, when: string | Timestamps): Entity {
  const { data: disk, content } = split(raw)
  const d = translate(disk, TO_CODE)
  const fallback = typeof when === 'string' ? { created: when, modified: when } : when
  const typed = withLinkReferences(build(id, d, content, fallback), disk)
  return { ...typed, extra: unknownKeys(disk, typed) } as Entity
}

/**
 * Reads the references written as links — the form Obsidian and TaskNotes
 * write — as their targets, and remembers what the disk held. Read as plain
 * text, `["[[refonte]]"]` became the string `[[refonte]]`: attached to nothing,
 * and written back as a string on the first save.
 */
function withLinkReferences(typed: Entity, disk: Record<string, unknown>): Entity {
  const record = typed as unknown as Record<string, unknown>
  const references: Record<string, ReadReference> = {}
  for (const { field, disk: key, many } of REFERENCE_FIELDS) {
    if (!(field in record)) continue
    const value = readReference(disk[key], many)
    if (value === undefined) continue
    record[field] = value
    references[field] = { disk: disk[key], value }
  }
  return Object.keys(references).length
    ? ({ ...record, references } as unknown as Entity)
    : typed
}

/**
 * Disk keys no field of the built entity accounts for, in their own spelling.
 *
 * A field the model owns but could not read — `liens:` written as a list,
 * `variables:` as anything but a mapping — counts as unknown too. Calling it
 * known because its name is would drop its value on the first save: the
 * typed side is empty, so nothing writes it back.
 */
function unknownKeys(
  disk: Record<string, unknown>,
  typed: Entity,
): Record<string, unknown> | undefined {
  const known = new Set<string>()
  for (const [k, v] of Object.entries(typed)) {
    if (v === undefined && disk[TO_DISK[k] ?? k] != null) continue
    known.add(k)
    known.add(TO_DISK[k] ?? k)
  }
  const rest = Object.entries(disk).filter(([k]) => !known.has(k))
  return rest.length ? Object.fromEntries(rest) : undefined
}

function build(
  id: string,
  d: Record<string, unknown>,
  content: string,
  fallback: Timestamps,
): Entity {
  const rawType = String(d.type ?? 'note')
  const type: EntityType = (TYPES as readonly string[]).includes(rawType)
    ? (rawType as EntityType)
    : 'note'

  const base = {
    id,
    title: String(d.title ?? fileName(id)),
    created: String(d.created ?? fallback.created),
    modified: String(d.modified ?? fallback.modified),
    content,
    links: extractLinks(content),
    tags: board(d.tags),
    area: text(d.area)?.trim() || undefined,
    // `variables` keeps its name on disk: it is already the word one would
    // write, in either language.
    variables:
      typeof d.variables === 'object' &&
      d.variables !== null &&
      !Array.isArray(d.variables)
        ? (d.variables as Record<string, unknown>)
        : undefined,
    bookmarks: readBookmarks(d.bookmarks),
  }

  switch (type) {
    case 'projet':
      return {
        ...base,
        type,
        status: (d.status as never) ?? 'actif',
        start: text(d.start),
        due: text(d.due),
        milestones: Array.isArray(d.milestones)
          ? (d.milestones.map((j) => translate(j, MILESTONE_TO_CODE)) as never)
          : [],
        repo: text(d.repo),
        doneWhen: text(d.doneWhen)?.trim() || undefined,
      }
    case 'action':
      return {
        ...base,
        type,
        status: (d.status as never) ?? 'a-faire',
        project: text(d.project),
        start: text(d.start),
        due: text(d.due),
        origin: (d.origin as never) ?? 'manuel',
        attendDe: text(d.attendDe)?.trim() || undefined,
        requestedBy: text(d.requestedBy)?.trim() || undefined,
        recurrence: text(d.recurrence)?.trim() || undefined,
        meeting: text(d.meeting),
      }
    case 'reunion':
      return {
        ...base,
        type,
        date: String(d.date ?? base.created),
        participants: board(d.participants),
        projects: board(d.projects),
        audio: text(d.audio),
        recurrence: text(d.recurrence)?.trim() || undefined,
        transcribedAt: text(d.transcribedAt),
        summary: text(d.summary),
      }
    case 'decision':
      return {
        ...base,
        type,
        date: String(d.date ?? base.created),
        project: text(d.project),
        meeting: text(d.meeting),
        context: String(d.context ?? ''),
        choice: String(d.choice ?? ''),
        consequences: String(d.consequences ?? ''),
      }
    case 'personne':
      return { ...base, type, email: text(d.email) }
    default:
      return { ...base, type: 'note', project: text(d.project) }
  }
}

/** Serialises an entity to file format. `content` and derived fields excluded. */
export function toFile(e: Entity): string {
  const { id: _id, content, links: _links, extra, references: _refs, ...remainder } = e
  const disk = translate(remainder, TO_DISK)
  if (Array.isArray(disk.jalons)) {
    disk.jalons = disk.jalons.map((j) => translate(j, MILESTONE_TO_DISK))
  }
  // The fields we own win: an entity edited in Cairn is the authority on them.
  // Everything else is given back exactly as it was read. An absent field is
  // no authority: spread as `undefined`, it would erase the value `extra`
  // kept because the model could not read it.
  const owned = Object.fromEntries(
    Object.entries(disk).filter(([, v]) => v !== undefined),
  )
  // A reference read as a link and left unchanged goes back as the link.
  return recompose({ ...extra, ...restoreReferences(e, owned) }, content)
}

const fileName = (path: string): string =>
  path.split('/').pop()?.replace(/\.md$/i, '') ?? path
