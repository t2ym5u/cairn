/**
 * The log of operations that changed the vault.
 *
 * Cairn writes into notes it did not create: a rename rewrites every inbound
 * link, a tag merge touches every note carrying the tag, an extraction creates
 * entities in bulk. Git makes those reversible, but Git shows *what* a diff
 * contains, never *which action* produced it — and a rename that rewrote
 * forty files looks, in `git diff`, exactly like forty unrelated edits.
 *
 * That is the whole value of this log, single-user or not: it lets one
 * reconstruct a chronology and find the commit worth reverting. It lives in the
 * application's data directory, never in the vault — it is a record *about* the
 * notes, not one of them.
 */

/**
 * What an operation has to carry.
 *
 * The rule, learned the hard way: **a count is not enough to undo.** Recording
 * `tag-rename { notes: 12 }` says twelve notes were rewritten and loses which
 * twelve — so merging a tag became irreversible from inside the application,
 * and « Git is the net » meant leaving the application mid-flow, which nobody
 * does. Operations therefore carry the identifiers they touched.
 *
 * The cost is a longer log file. It is a text file capped at two thousand
 * entries; the trade is not close.
 */
export type Operation =
  | { kind: 'create'; id: string; from?: string }
  | { kind: 'rename'; id: string; to: string; links: string[] }
  | { kind: 'move'; id: string; to: string; links: string[] }
  /** `contenu` is what the note held, so a deletion can be undone. */
  | { kind: 'delete'; id: string; contenu?: string }
  | { kind: 'tag-rename'; from: string; to: string; notes: string[] }
  | { kind: 'tag-delete'; from: string; notes: string[] }
  | { kind: 'extract'; meeting: string; created: string[] }
  | { kind: 'vault'; path: string }
  /**
   * An undo, recorded like anything else.
   *
   * It is deliberately not itself undoable: chaining undo onto undo is a redo,
   * and a button that alternates between two meanings is a button nobody
   * trusts. The history stays complete all the same.
   */
  | { kind: 'undo'; quoi: string }

export interface Entree {
  /** ISO instant. Precise to the second is enough to order a day's work. */
  at: string
  op: Operation
}

const nom = (id: string): string => id.split('/').pop()?.replace(/\.md$/i, '') ?? id

/** The containing folder of an identifier, « la racine » when there is none. */
export const folderOf = (id: string): string =>
  id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : ''

const notes = (n: number): string => `${n} note${n > 1 ? 's' : ''}`

/** One readable French line per entry. The log is for a human to read. */
export function describeOperation(op: Operation): string {
  switch (op.kind) {
    case 'create':
      return op.from
        ? `Note « ${nom(op.id)} » créée depuis « ${nom(op.from)} »`
        : `Note « ${nom(op.id)} » créée`
    case 'rename':
      return `Note « ${nom(op.id)} » renommée en « ${nom(op.to)} »${
        op.links.length ? `, ${notes(op.links.length)} réécrites` : ''
      }`
    case 'move':
      return `Note « ${nom(op.id)} » déplacée vers ${folderOf(op.to) || 'la racine'}${
        op.links.length ? `, ${notes(op.links.length)} réécrites` : ''
      }`
    case 'delete':
      return `Note « ${nom(op.id)} » supprimée`
    case 'tag-rename':
      return `Tag #${op.from} renommé en #${op.to} dans ${notes(op.notes.length)}`
    case 'tag-delete':
      return `Tag #${op.from} retiré de ${notes(op.notes.length)}`
    case 'extract': {
      const n = op.created.length
      return `${n} entité${n > 1 ? 's' : ''} créée${n > 1 ? 's' : ''} depuis « ${nom(
        op.meeting,
      )} »`
    }
    case 'vault':
      return `Coffre ouvert : ${op.path}`
    case 'undo':
      return `Annulé : ${op.quoi}`
  }
}

/** Whether an operation rewrote notes other than its own target. */
export const touchesSeveralNotes = (op: Operation): boolean =>
  ('links' in op && op.links.length > 0) ||
  ('notes' in op && op.notes.length > 0) ||
  (op.kind === 'extract' && op.created.length > 0)

/* ------------------------------------------------------------ sérialisation */

/**
 * Parses a JSONL log, skipping anything unreadable.
 *
 * A log is append-only and may be truncated by a crash mid-write: one broken
 * last line must not cost the whole history.
 */
export function analyser(raw: string): Entree[] {
  const output: Entree[] = []
  for (const ligne of raw.split('\n')) {
    if (!ligne.trim()) continue
    try {
      const e = JSON.parse(ligne) as Entree
      if (typeof e?.at === 'string' && typeof e?.op?.kind === 'string') output.push(e)
    } catch {
      // Ligne illisible : on garde le reste.
    }
  }
  return output
}

export const serialise = (e: Entree): string => `${JSON.stringify(e)}\n`

/**
 * Caps the log's length.
 *
 * It is a convenience, not an accounting record: keeping the last few thousand
 * operations covers any chronology one would actually reconstruct, and bounds
 * a file that nothing else would ever shrink.
 */
export const MAX_ENTRIES = 2000

export const prune = (entrees: Entree[], max = MAX_ENTRIES): Entree[] =>
  entrees.length <= max ? entrees : entrees.slice(entrees.length - max)
