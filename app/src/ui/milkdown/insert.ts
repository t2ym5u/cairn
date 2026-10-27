/**
 * Builds and inserts the blocks chosen from the « / » menu.
 *
 * Each insertion replaces the current paragraph, slash and filter included.
 * Node types are looked up by name and absence is tolerated: a removed plugin
 * must not crash the editor.
 */
import type { Ctx } from '@milkdown/ctx'
import { parserCtx } from '@milkdown/core'
import { Fragment, type Node, type Schema } from '@milkdown/prose/model'
import { TextSelection } from '@milkdown/prose/state'
import type { EditorView } from '@milkdown/prose/view'
import type { Insertion } from './insertions'

function build(block: Insertion['block'], schema: Schema): Node | null {
  const n = schema.nodes
  const paragraph = () => n.paragraph?.create() ?? null

  switch (block.genre) {
    case 'markdown':
      // Parsed by the caller, which alone holds the Milkdown context.
      return null
    case 'titre':
      return n.heading?.create({ level: block.level }) ?? null
    case 'code':
      return n.code_block?.create({ language: block.langage, meta: block.meta }) ?? null
    case 'citation': {
      const p = paragraph()
      return p && n.blockquote ? n.blockquote.create(null, p) : null
    }
    case 'separateur':
      return n.hr?.create() ?? null
    case 'liste':
    case 'taches': {
      const p = paragraph()
      const item = n.list_item
      const list =
        block.genre === 'taches'
          ? n.bullet_list
          : block.ordonnee
            ? n.ordered_list
            : n.bullet_list
      if (!p || !item || !list) return null
      // In GFM a checkbox is a list item carrying `checked`.
      const attrs = block.genre === 'taches' ? { checked: false } : null
      return list.create(null, item.create(attrs, p))
    }
  }
}

/**
 * Replaces the current block with the insertion. `depuis` points at the slash.
 *
 * A template is parsed from its Markdown, so it may hold several blocks, lists
 * or fences — anything a note can carry.
 */
export function inserer(
  ctx: Ctx,
  view: EditorView,
  insertion: Insertion,
  depuis: number,
): boolean {
  let remplacement: Node | Fragment | null = build(insertion.block, view.state.schema)
  if (!remplacement && insertion.block.genre === 'markdown') {
    const doc = ctx.get(parserCtx)(insertion.block.markdown)
    if (!doc || !doc.content.childCount) return false
    remplacement = doc.content
  }
  if (!remplacement) return false

  const curseur = view.state.selection.from
  let tr = view.state.tr.delete(depuis, curseur)

  const $pos = tr.selection.$from
  const start = $pos.before($pos.depth)
  const end = $pos.after($pos.depth)
  tr = tr.replaceWith(start, end, remplacement)

  // Put the caret inside the new block rather than after it.
  const cible = tr.doc.resolve(Math.min(start + 1, tr.doc.content.size))
  tr = tr.setSelection(TextSelection.near(cible))

  view.dispatch(tr.scrollIntoView())
  view.focus()
  return true
}
