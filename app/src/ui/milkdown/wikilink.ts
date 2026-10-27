/**
 * Wikilinks `[[target]]` and `[[target|alias]]` as a node in their own right.
 *
 * Markdown knows nothing of this construct: left as text it comes back escaped
 * as `\[\[target]]` and stops being a link. So it becomes a real inline node —
 * which also makes it clickable inside the editor.
 *
 * Unlike `fence-meta.ts`, this file is a lasting feature: target completion and
 * showing the note's title rather than its path will land here.
 */
import type { MarkdownNode } from '@milkdown/transformer'
import { $nodeSchema, $remark } from '@milkdown/utils'

const MOTIF = /\[\[([^\]\n]+?)\]\]/g

interface NoeudWikilink extends MarkdownNode {
  type: 'wikilink'
  value: string
  alias?: string
}

/** Splits a text node on `[[…]]`. Returns an empty list when there are none. */
function split(text: string): MarkdownNode[] {
  const output: MarkdownNode[] = []
  let dernier = 0
  for (const m of text.matchAll(MOTIF)) {
    const i = m.index!
    if (i > dernier) {
      output.push({ type: 'text', value: text.slice(dernier, i) } as MarkdownNode)
    }
    const [cible, alias] = m[1].split('|')
    output.push({
      type: 'wikilink',
      value: cible.trim(),
      alias: alias?.trim(),
    } as NoeudWikilink)
    dernier = i + m[0].length
  }
  if (!output.length) return []
  if (dernier < text.length) {
    output.push({ type: 'text', value: text.slice(dernier) } as MarkdownNode)
  }
  return output
}

/**
 * Recursive walk: replaces text nodes containing wikilinks.
 *
 * Typed on `unknown`: the incoming tree is an mdast `Root`, whose types do not
 * line up with Milkdown's `MarkdownNode` even though the structure is the same.
 */
function transformer(noeud: unknown): void {
  const enfants = (noeud as { children?: MarkdownNode[] }).children
  if (!enfants) return
  const output: MarkdownNode[] = []
  for (const enfant of enfants) {
    if (enfant.type === 'text' && typeof enfant.value === 'string') {
      const parts = split(enfant.value)
      output.push(...(parts.length ? parts : [enfant]))
    } else {
      transformer(enfant)
      output.push(enfant)
    }
  }
  ;(noeud as { children: MarkdownNode[] }).children = output
}

export const wikilinkRemark = $remark('wikilink', () => {
  // A plain function rather than an arrow: `this` carries the unified registry,
  // where we declare how to write the node back to Markdown.
  return function (this: { data: () => { toMarkdownExtensions?: unknown[] } }) {
    const data = this.data()
    data.toMarkdownExtensions ??= []
    const extensions = data.toMarkdownExtensions
    extensions.push({
      handlers: {
        wikilink: (n: NoeudWikilink) =>
          n.alias ? `[[${n.value}|${n.alias}]]` : `[[${n.value}]]`,
      },
    })
    return (tree: unknown) => transformer(tree)
  }
})

/** Inline atomic node: the link is one unit, not editable text. */
export const wikilinkSchema = $nodeSchema('wikilink', () => ({
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  attrs: { cible: { default: '' }, alias: { default: '' } },
  parseDOM: [
    {
      tag: 'a[data-lien]',
      getAttrs: (dom) => ({
        cible: (dom as HTMLElement).dataset.lien ?? '',
        alias: (dom as HTMLElement).dataset.alias ?? '',
      }),
    },
  ],
  toDOM: (node) => [
    'a',
    {
      'data-lien': node.attrs.cible,
      'data-alias': node.attrs.alias,
      class: 'wikilink',
      href: '#',
    },
    node.attrs.alias || node.attrs.cible,
  ],
  parseMarkdown: {
    match: (node) => node.type === 'wikilink',
    runner: (state, node, type) => {
      state.addNode(type, {
        cible: (node.value as string) ?? '',
        alias: ((node as NoeudWikilink).alias as string) ?? '',
      })
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === 'wikilink',
    runner: (state, node) => {
      state.addNode('wikilink', undefined, node.attrs.cible, {
        alias: node.attrs.alias || undefined,
      })
    },
  },
}))

export const wikilink = [wikilinkRemark, wikilinkSchema].flat()
