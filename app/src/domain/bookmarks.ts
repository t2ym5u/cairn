/**
 * A note's links to the outside: `liens:` in the frontmatter.
 *
 * ```yaml
 * liens:
 *   Confluence: https://wiki.example.com/display/ORS
 *   Tableau de bord: https://grafana.example.com/d/ors
 *   Spécification: ~/Documents/ors/spec.pdf
 * ```
 *
 * A link in the body already worked. What it could not be is a *property*:
 * the same place on every note, edited by a control, read by Obsidian as a
 * field — the step between « Cairn opens what I point it at » and « a subject
 * carries its Confluence, its board and its repository with it ».
 *
 * A mapping rather than a list: the label is what one reads, and a list of
 * bare addresses is the catch-all this field exists to avoid. Two links under
 * one label would be one too many to tell apart.
 *
 * Named `bookmarks` in the code because `links` already means the wikilinks
 * found in the body.
 */
export type Bookmarks = Record<string, string>

/**
 * Reads the frontmatter value, or `undefined` when it is not a mapping.
 *
 * `undefined` hands the value back to `extra`, untouched: a `liens:` written
 * as a list by another tool is not ours to reinterpret. Values are read as
 * text; an empty one stays, it is a row being filled.
 */
export function readBookmarks(v: unknown): Bookmarks | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined
  const out: Bookmarks = {}
  for (const [label, target] of Object.entries(v as Record<string, unknown>)) {
    out[label] = target === null || target === undefined ? '' : String(target)
  }
  return Object.keys(out).length ? out : undefined
}

export type Target = { kind: 'url'; url: string } | { kind: 'path'; path: string }

/**
 * What opening a link means.
 *
 * Anything with a scheme is an address, handed to the system — which of them
 * actually open is the Tauri scope's call, and a refused one says so in the
 * error banner. Anything else is a path: absolute, `~/`, or relative to the
 * vault, resolved by the shell adapter (`absolutePath`).
 *
 * `C:` would read as a scheme. Cairn targets macOS; the rule is not bent for
 * a platform it does not run on.
 */
export function bookmarkTarget(raw: string): Target | null {
  const v = raw.trim()
  if (!v) return null
  if (/^[a-z][\w+.-]*:/i.test(v)) return { kind: 'url', url: v }
  return { kind: 'path', path: v }
}

/** Adds a row under a free label — never silently over an existing one. */
export function addBookmark(b: Bookmarks, base = 'lien'): Bookmarks {
  let label = base
  let n = 2
  while (label in b) label = `${base} ${n++}`
  return { ...b, [label]: '' }
}

/**
 * Renames a row, or returns the links untouched.
 *
 * Refused on an empty label and on a label already taken: the second would
 * overwrite its neighbour and lose an address without a word. Rebuilt in
 * order, so the row being renamed does not jump.
 */
export function renameBookmark(b: Bookmarks, from: string, to: string): Bookmarks {
  const clean = to.trim()
  if (!(from in b) || clean === from) return b
  if (!clean || clean in b) return b
  const next: Bookmarks = {}
  for (const [k, v] of Object.entries(b)) next[k === from ? clean : k] = v
  return next
}

/** Sets a row's address. An unknown label writes nothing. */
export const setBookmark = (b: Bookmarks, label: string, target: string): Bookmarks =>
  label in b ? { ...b, [label]: target.trim() } : b

export const removeBookmark = (b: Bookmarks, label: string): Bookmarks => {
  const { [label]: _removed, ...remainder } = b
  return remainder
}

/** The links worth showing under the title: those that lead somewhere. */
export const openableBookmarks = (b: Bookmarks | undefined): [string, string][] =>
  Object.entries(b ?? {}).filter(([, target]) => bookmarkTarget(target) !== null)
