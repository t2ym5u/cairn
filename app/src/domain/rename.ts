/**
 * Rewriting wikilinks when a file moves.
 *
 * Moving a note breaks every link pointing at it. Since a link can be written
 * several ways — with or without `.md`, with an alias, with an anchor — the
 * rewrite has to recognise every form while preserving what the author wrote.
 */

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
    const remplacement = keepExtension ? fresh : withoutExtension(fresh)
    const tail = [
      anchor !== undefined ? `#${anchor}` : '',
      alias !== undefined ? `|${alias}` : '',
    ]
    return `[[${remplacement}${tail.join('')}]]`
  })
}
