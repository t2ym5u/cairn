/**
 * Where the block handle lands.
 *
 * `BlockProvider` places it flush against the left edge of the active
 * element's box, vertically centred on the whole block. Two things are wrong
 * with that in a list:
 *
 * - a list item's left edge is where its **text** starts; the bullet is drawn
 *   outside the box, in the list's own left padding — so « flush left » means
 *   « on top of the bullet » ;
 * - a block spanning several lines gets its handle at mid-height, far from the
 *   line one is actually pointing at.
 *
 * The arithmetic lives here, on plain numbers, so it reads and tests without a
 * browser. `BlockEditor.vue` does the measuring.
 */

/** Breathing space between the handle and the block it belongs to. */
const GAP = 4

export interface HandleMeasures {
  /** Left padding of the list holding the item — `0` outside a list. */
  gutter: number
  /** Line height of the block, i.e. the height of its first line. */
  lineHeight: number
  /** Height of the handle itself. */
  handleHeight: number
}

/**
 * Offsets for a `left-start` placement: `mainAxis` pushes left, `crossAxis`
 * pushes down.
 *
 * A measurement that is not a number — `line-height: normal` reads as `NaN` —
 * costs its correction, never the whole position.
 */
export function handleOffset(m: HandleMeasures): {
  mainAxis: number
  crossAxis: number
} {
  const gutter = Number.isFinite(m.gutter) ? m.gutter : 0
  const centred =
    Number.isFinite(m.lineHeight) && Number.isFinite(m.handleHeight)
      ? (m.lineHeight - m.handleHeight) / 2
      : 0
  return { mainAxis: gutter + GAP, crossAxis: centred }
}
