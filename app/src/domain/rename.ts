/**
 * Rewriting references when a file moves.
 *
 * Moving a note breaks every link pointing at it. Since a link can be written
 * several ways — with or without `.md`, with an alias, with an anchor — the
 * rewrite has to recognise every form while preserving what the author wrote.
 *
 * The body is only half of it: the frontmatter carries references too — an
 * action's `projet:`, a meeting's `participants:`. See `retarget`.
 */

import type { Entity } from './types'

const withoutExtension = (id: string): string => id.replace(/\.md$/i, '')

/** True when a link's target names this entity. */
export function targetsEntity(target: string, id: string): boolean {
  const c = withoutExtension(target.trim())
  return c === withoutExtension(id)
}

/**
 * Rewrites links pointing at `ancien` to `fresh`, inside a body.
 *
 * Alias and anchor are kept as they stand: they belong to the link's author,
 * not to the moved file. The `.md` extension is kept only when the original
 * link carried it.
 */
export function replaceLinks(content: string, ancien: string, fresh: string): string {
  return content.replace(/\[\[([^\]\n]+?)\]\]/g, (integer, interieur: string) => {
    const [avantAlias, alias] = interieur.split('|')
    const [target, anchor] = avantAlias.split('#')
    if (!targetsEntity(target, ancien)) return integer

    const keepExtension = /\.md$/i.test(target.trim())
    const replacement = keepExtension ? fresh : withoutExtension(fresh)
    const tail = [
      anchor !== undefined ? `#${anchor}` : '',
      alias !== undefined ? `|${alias}` : '',
    ]
    return `[[${replacement}${tail.join('')}]]`
  })
}

/* ------------------------------------------------- the fields, not the body */

/**
 * Fields holding one identifier, and fields holding a list of them.
 *
 * `attendDe` is deliberately absent: the type says it is free text, so a value
 * that happens to look like a path is a coincidence, not a reference.
 * `repo` and `audio` are absent too — they are paths, but not to entities.
 *
 * Like `TO_DISK` in `frontmatter.ts`, this list is held by hand: a reference
 * field added to `types.ts` with no entry here would quietly stop following.
 */
const SINGLE = ['project', 'meeting'] as const
const MULTIPLE = ['participants', 'projects'] as const

/** Rewrites one stored reference, keeping the extension as it was written. */
const follow = (value: string, ancien: string, fresh: string): string | undefined => {
  if (!targetsEntity(value, ancien)) return undefined
  return /\.md$/i.test(value.trim()) ? fresh : withoutExtension(fresh)
}

/**
 * Follows a moved entity through the **frontmatter** of one that refers to it.
 *
 * `replaceLinks` covers the body, and for a long while that looked like the
 * whole job — but what attaches an action to its project is the `projet:`
 * field, not a wikilink, and the index only ever knew about links. Moving a
 * project therefore left every one of its actions pointing at a path that no
 * longer existed: progress fell to zero, the actions came loose, and nothing
 * said a word.
 *
 * Returns `null` when the entity referred to nothing that moved — the caller
 * writes only what changed, as it already does for an untouched body.
 */
export function retarget<E extends Entity>(
  entity: E,
  ancien: string,
  fresh: string,
): E | null {
  // Spread rather than cast: the entity union carries no index signature.
  const fields: Record<string, unknown> = { ...entity }
  const changes: Record<string, unknown> = {}

  for (const field of SINGLE) {
    const value = fields[field]
    if (typeof value !== 'string') continue
    const moved = follow(value, ancien, fresh)
    if (moved !== undefined) changes[field] = moved
  }

  for (const field of MULTIPLE) {
    const list = fields[field]
    if (!Array.isArray(list)) continue
    let touched = false
    const moved = list.map((value: unknown) => {
      if (typeof value !== 'string') return value
      const next = follow(value, ancien, fresh)
      if (next === undefined) return value
      touched = true
      return next
    })
    if (touched) changes[field] = moved
  }

  return Object.keys(changes).length ? { ...entity, ...changes } : null
}
