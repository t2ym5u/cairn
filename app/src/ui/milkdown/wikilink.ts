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

const PATTERN = /\[\[([^\]\n]+?)\]\]/g

interface WikilinkNode extends MarkdownNode {
  type: 'wikilink'
  value: string
  alias?: string
}

/** Splits a text node on `[[…]]`. Returns an empty list when there are none. */
function split(text: string): MarkdownNode[] {
  const output: MarkdownNode[] = []
  let latest = 0
  for (const m of text.matchAll(PATTERN)) {
    const i = m.index!
    if (i > latest) {
      output.push({ type: 'text', value: text.slice(latest, i) } as MarkdownNode)
    }
    const [target, alias] = m[1].split('|')
    output.push({
      type: 'wikilink',
      value: target.trim(),
      alias: alias?.trim(),
    } as WikilinkNode)
    latest = i + m[0].length
  }
  if (!output.length) return []
  if (latest < text.length) {
    output.push({ type: 'text', value: text.slice(latest) } as MarkdownNode)
  }
  return output
}

/**
 * Recursive walk: replaces text nodes containing wikilinks.
 *
 * Typed on `unknown`: the incoming tree is an mdast `Root`, whose types do not
 * line up with Milkdown's `MarkdownNode` even though the structure is the same.
 */
function transform(node: unknown): void {
  const enfants = (node as { children?: MarkdownNode[] }).children
  if (!enfants) return
  const output: MarkdownNode[] = []
  for (const enfant of enfants) {
    if (enfant.type === 'text' && typeof enfant.value === 'string') {
      const parts = split(enfant.value)
      output.push(...(parts.length ? parts : [enfant]))
    } else {
      transform(enfant)
      output.push(enfant)
    }
  }
  ;(node as { children: MarkdownNode[] }).children = output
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
        wikilink: (n: WikilinkNode) =>
          n.alias ? `[[${n.value}|${n.alias}]]` : `[[${n.value}]]`,
      },
    })
    return (tree: unknown) => transform(tree)
  }
})

/** Inline atomic node: the link is one unit, not editable text. */
export const wikilinkSchema = $nodeSchema('wikilink', () => ({
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  attrs: { target: { default: '' }, alias: { default: '' } },
  parseDOM: [
    {
      tag: 'a[data-lien]',
      getAttrs: (dom) => ({
        target: (dom as HTMLElement).dataset.link ?? '',
        alias: (dom as HTMLElement).dataset.alias ?? '',
      }),
    },
  ],
  toDOM: (node) => [
    'a',
    {
      'data-lien': node.attrs.target,
      'data-alias': node.attrs.alias,
      class: 'wikilink',
      href: '#',
    },
    node.attrs.alias || node.attrs.target,
  ],
  parseMarkdown: {
    match: (node) => node.type === 'wikilink',
    runner: (state, node, type) => {
      state.addNode(type, {
        target: (node.value as string) ?? '',
        alias: ((node as WikilinkNode).alias as string) ?? '',
      })
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === 'wikilink',
    runner: (state, node) => {
      state.addNode('wikilink', undefined, node.attrs.target, {
        alias: node.attrs.alias || undefined,
      })
    },
  },
}))

export const wikilink = [wikilinkRemark, wikilinkSchema].flat()
