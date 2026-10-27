/**
 * VS Code shortcuts transposed to the block editor.
 *
 * VS Code moves **lines**; Milkdown handles **blocks**: a paragraph, a heading,
 * a whole list. The transposition is deliberate — moving a line out of the
 * middle of a list would make no sense in a structured document.
 *
 * Every command works at the document's top level: that is the scale at which
 * a block moves without breaking its container.
 */
import { keymap } from '@milkdown/prose/keymap'
import { TextSelection, type Command } from '@milkdown/prose/state'
import { $prose } from '@milkdown/utils'

/** Bounds of the top-level block holding the caret. */
function currentBlock(
  state: Parameters<Command>[0],
): { start: number; end: number } | null {
  const $pos = state.selection.$from
  if ($pos.depth < 1) return null
  return { start: $pos.before(1), end: $pos.after(1) }
}

/** Swaps the current block with its neighbour. `-1` up, `1` down. */
export const moveBlock =
  (direction: -1 | 1): Command =>
  (state, dispatch) => {
    const bounds = currentBlock(state)
    if (!bounds) return false
    const { start, end } = bounds
    const noeud = state.doc.nodeAt(start)
    if (!noeud) return false

    const sibling =
      direction < 0
        ? state.doc.resolve(start).nodeBefore
        : state.doc.resolve(end).nodeAfter
    // No neighbour: we are already at the end, so the key must stay inert.
    if (!sibling) return false

    if (!dispatch) return true
    const offsetBy = state.selection.from - start
    const tr = state.tr.delete(start, end)
    // Moving down, the deletion has shifted every position after it.
    const insertion =
      direction < 0 ? start - sibling.nodeSize : end + sibling.nodeSize - (end - start)
    tr.insert(insertion, noeud)
    tr.setSelection(
      TextSelection.near(
        tr.doc.resolve(Math.min(insertion + offsetBy, tr.doc.content.size)),
      ),
    )
    dispatch(tr.scrollIntoView())
    return true
  }

/** Inserts a copy of the current block just below it. */
export const duplicateBlock: Command = (state, dispatch) => {
  const bounds = currentBlock(state)
  if (!bounds) return false
  const noeud = state.doc.nodeAt(bounds.start)
  if (!noeud) return false
  if (!dispatch) return true
  dispatch(state.tr.insert(bounds.end, noeud.copy(noeud.content)).scrollIntoView())
  return true
}

export const deleteBlock: Command = (state, dispatch) => {
  const bounds = currentBlock(state)
  if (!bounds) return false
  if (!dispatch) return true
  dispatch(state.tr.delete(bounds.start, bounds.end).scrollIntoView())
  return true
}

/** `Mod` maps to ⌘ on macOS and Ctrl elsewhere. */
export const blockShortcuts = $prose(() =>
  keymap({
    'Alt-ArrowUp': moveBlock(-1),
    'Alt-ArrowDown': moveBlock(1),
    'Shift-Alt-ArrowDown': duplicateBlock,
    'Shift-Alt-ArrowUp': duplicateBlock,
    'Mod-Shift-k': deleteBlock,
  }),
)
