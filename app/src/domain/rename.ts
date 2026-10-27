/**
 * Rewriting wikilinks when a file moves.
 *
 * Moving a note breaks every link pointing at it. Since a link can be written
 * several ways — with or without `.md`, with an alias, with an anchor — the
 * rewrite has to recognise every form while preserving what the author wrote.
 */

const withoutExtension = (id: string): string => id.replace(/\.md$/i, '')

/** True when a link's target names this entity. */
export function targetsEntity(cible: string, id: string): boolean {
  const c = withoutExtension(cible.trim())
  return c === withoutExtension(id)
}

/**
 * Rewrites links pointing at `ancien` to `nouveau`, inside a body.
 *
 * Alias and anchor are kept as they stand: they belong to the link's author,
 * not to the moved file. The `.md` extension is kept only when the original
 * link carried it.
 */
export function replaceLinks(content: string, ancien: string, nouveau: string): string {
  return content.replace(/\[\[([^\]\n]+?)\]\]/g, (integer, interieur: string) => {
    const [avantAlias, alias] = interieur.split('|')
    const [cible, anchor] = avantAlias.split('#')
    if (!targetsEntity(cible, ancien)) return integer

    const keepExtension = /\.md$/i.test(cible.trim())
    const remplacement = keepExtension ? nouveau : withoutExtension(nouveau)
    const suite = [
      anchor !== undefined ? `#${anchor}` : '',
      alias !== undefined ? `|${alias}` : '',
    ]
    return `[[${remplacement}${suite.join('')}]]`
  })
}
