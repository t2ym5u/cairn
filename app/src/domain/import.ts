/**
 * Reading an existing vault, and proposing what to make of it.
 *
 * Since ADR-0014 dropped Obsidian, opening an existing vault is a **migration**
 * rather than a convenience — and the hard part is not the files. The files are
 * already Markdown; Cairn opens them as they are. The hard part is that they
 * are **untyped**: every one of them arrives as a plain `note`, which means a
 * wall of orphans and indicators that say nothing.
 *
 * So this module reads the shape of what is there and **proposes** types. It
 * proposes and never applies: guessing wrong on someone's four years of notes
 * is not a mistake one can walk back from the interface, and a migration that
 * surprises you is a migration you undo by deleting the application.
 */
import { split } from './frontmatter'

export interface RawNote {
  /** Path relative to the vault root. */
  id: string
  content: string
}

export interface Survey {
  total: number
  /** Already carrying a `type:` — typically written by Cairn before. */
  already: number
  /** With unchecked task boxes: the strongest signal of a project. */
  withTasks: number
  /** Top-level folders, with their note counts, biggest first. */
  folders: { name: string; notes: number }[]
  /** Tags found, most frequent first. */
  tags: { tag: string; nombre: number }[]
}

const TASK = /^\s*(?:[-*+]|\d+[.)])\s+\[ \]/m
const TASK_COUNT = /^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]/gm
const TAG_INLINE = /(?:^|\s)#([\w-]{2,})/g

const folderOf = (id: string): string => (id.includes('/') ? id.split('/')[0] : '')

/** Reads the vault without changing anything. */
export function survey(notes: RawNote[]): Survey {
  const folders = new Map<string, number>()
  const tags = new Map<string, number>()
  let already = 0
  let withTasks = 0

  for (const n of notes) {
    const { data, content } = split(n.content)
    if (data.type) already++
    if (TASK.test(content)) withTasks++

    const d = folderOf(n.id)
    if (d) folders.set(d, (folders.get(d) ?? 0) + 1)

    const seen = new Set<string>()
    for (const t of Array.isArray(data.tags) ? data.tags : []) seen.add(String(t))
    for (const m of content.matchAll(TAG_INLINE)) seen.add(m[1])
    for (const t of seen) tags.set(t, (tags.get(t) ?? 0) + 1)
  }

  const sortBy = <T>(m: Map<string, number>, cle: (k: string, v: number) => T): T[] =>
    [...m]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))
      .map(([k, v]) => cle(k, v))

  return {
    total: notes.length,
    already,
    withTasks,
    folders: sortBy(folders, (name, notes_) => ({ name, notes: notes_ })),
    tags: sortBy(tags, (tag, nombre) => ({ tag, nombre })),
  }
}

export type ProposedType = 'projet' | 'reunion'

export interface Proposal {
  id: string
  type: ProposedType
  /** Why, as a translation key. The reason is what makes the proposal judgeable. */
  pattern: string
  /** Supporting figure, when there is one. */
  nombre?: number
}

/** Folder names that have meant « project » long before this application. */
const PROJECT_FOLDERS = ['projets', 'projects', 'project', 'projet']
const MEETING_FOLDERS = [
  'reunions',
  'réunions',
  'meetings',
  'meeting',
  'cr',
  'comptes-rendus',
]

/** A date at the head of a file name: `2026-03-10-point-hebdo.md`. */
const DATE_NAME = /(?:^|\/)(\d{4}-\d{2}-\d{2})[-_ ]/

/**
 * What the vault's shape suggests.
 *
 * Three signals, and deliberately no more. A cleverer guesser would be right
 * more often and wrong less visibly — and a wrong proposal one cannot see the
 * reason for is one nobody can judge. Every proposal here states why.
 *
 * Notes that already carry a type are never proposed: they have been settled.
 */
export function propose(notes: RawNote[], seuilTaches = 3): Proposal[] {
  const out: Proposal[] = []

  for (const n of notes) {
    const { data, content } = split(n.content)
    if (data.type) continue

    const folder = folderOf(n.id).toLowerCase()

    if (MEETING_FOLDERS.includes(folder) || DATE_NAME.test(n.id)) {
      out.push({ id: n.id, type: 'reunion', pattern: 'import.pattern.meeting' })
      continue
    }

    if (PROJECT_FOLDERS.includes(folder)) {
      out.push({ id: n.id, type: 'projet', pattern: 'import.pattern.folder' })
      continue
    }

    const taches = [...content.matchAll(TASK_COUNT)].length
    if (taches >= seuilTaches) {
      out.push({
        id: n.id,
        type: 'projet',
        pattern: 'import.pattern.tasks',
        nombre: taches,
      })
    }
  }

  return out
}

/**
 * A project limit that does not insult the vault it lands on.
 *
 * Five is the recommendation, but a vault arriving with forty candidates would
 * be refused forty times over before anything could be done. So the limit
 * starts at what is there, and the review is what brings it down — the limit
 * is a discipline to adopt, not a punishment for the past.
 */
export const startingLimit = (candidates: number, recommande = 5): number =>
  Math.max(recommande, Math.min(candidates, 50))
