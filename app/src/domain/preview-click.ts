/**
 * What a click in the preview means.
 *
 * Three things can want the same click: the checkbox itself, a link inside the
 * task's own text, and the task line as a whole. Clicking the line to tick it
 * is a real convenience — the box is a 13-pixel target — but it must never
 * steal a click that was aimed at something else, and that ordering is the
 * whole rule. Pure, so the ordering can be tested without a document.
 */

export interface Click {
  /** The click landed on the checkbox itself. */
  onBox: boolean
  /** It landed on a link or a wikilink. */
  onLink: boolean
  /** It landed somewhere inside a task's list item. */
  inTask: boolean
  /**
   * Text is selected.
   *
   * A click that ends a drag-selection is not a click on the line: ticking a
   * task because someone selected its words would be infuriating, and the
   * selection is the only evidence available that this is what happened.
   */
  selecting: boolean
}

export type Intent = 'box' | 'link' | 'task' | null

/**
 * Decides, in order of how specific the target is.
 *
 * The checkbox wins over everything, a link wins over the line, and the line
 * only catches what nothing else wanted.
 */
export function clickIntent(c: Click): Intent {
  if (c.onBox) return 'box'
  if (c.onLink) return 'link'
  if (c.inTask && !c.selecting) return 'task'
  return null
}
