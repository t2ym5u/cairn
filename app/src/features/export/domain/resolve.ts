/**
 * Turning a note's live blocks into something paper can carry.
 *
 * A block that runs on screen — a query, say — means nothing printed as its
 * source. Each feature that draws a fence may say what it looks like on paper
 * (`toPaper`), and this replaces the fence by that Markdown before anything
 * is rendered, so the PDF and the DOCX both benefit without either knowing
 * which features exist (ADR-0017).
 */
import type { IndexPort } from '../../api'

export interface PaperFence {
  claims(info: string): boolean
  toPaper(source: string, index: IndexPort): Promise<string>
}

const FENCE = /^[ \t]*```([^\n`]*)\r?\n([\s\S]*?)^[ \t]*```[ \t]*$/gm

/**
 * Replaces every claimed fence by its paper form.
 *
 * A fence that fails is **left as it is** rather than dropped: the reader then
 * sees something is wrong, which beats a document silently missing a table
 * its author expected. A fence nobody claims is left too.
 */
export async function resolveBlocks(
  markdown: string,
  fences: readonly PaperFence[],
  index: IndexPort,
): Promise<string> {
  let out = ''
  let caret = 0
  for (const m of markdown.matchAll(FENCE)) {
    const owner = fences.find((f) => f.claims(m[1].trim()))
    if (!owner) continue
    out += markdown.slice(caret, m.index)
    caret = m.index + m[0].length
    try {
      out += await owner.toPaper(m[2], index)
    } catch {
      out += m[0]
    }
  }
  return out + markdown.slice(caret)
}
