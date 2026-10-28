/**
 * Finding a diagnostic's spot in a document that has no lines.
 *
 * The linter reports a line number, which means something in the source
 * editor and nothing at all in the block editor — and the block editor is the
 * mode one switches to in order to fix what was reported. So the diagnostic
 * carries an `Anchor` (see `lint.ts`), and this walks the document looking for
 * what it names.
 *
 * A wikilink is searched **as a node**, never as text: the block editor holds
 * it as an inline node of its own, whose `[[…]]` brackets exist nowhere in
 * the document.
 */
import type { Node } from '@milkdown/prose/model'
import type { Anchor } from '../../features/formatting/domain/lint'

export interface Hit {
  from: number
  to: number
  /** A node to select whole, rather than a range of text. */
  atom: boolean
}

/** Same key the linter counts headings by: two titles differing only in case
 * make the same anchor, so they must be matched the same way here. */
const key = (text: string) => text.trim().toLowerCase()

export function findAnchor(doc: Node, anchor: Anchor): Hit | null {
  if (anchor.kind === 'none') return null

  const hits: Hit[] = []
  let seen = 0

  doc.descendants((node, pos) => {
    if (hits.length) return false

    if (anchor.kind === 'link') {
      if (node.type.name === 'wikilink' && node.attrs.target === anchor.target) {
        hits.push({ from: pos, to: pos + node.nodeSize, atom: true })
      }
      // An atom has no children worth walking into.
      return !node.isAtom
    }

    if (node.type.name === 'heading' && key(node.textContent) === key(anchor.text)) {
      if (seen++ === anchor.nth) {
        // Inside the heading, not around it: selecting the node itself would
        // put the whole block in a node selection, and typing would replace
        // it.
        hits.push({ from: pos + 1, to: pos + node.nodeSize - 1, atom: false })
      }
      return false
    }
    return true
  })

  return hits[0] ?? null
}
