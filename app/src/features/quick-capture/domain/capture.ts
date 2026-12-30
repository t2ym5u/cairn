/**
 * A capture: an idea caught on the fly, filed apart to be sorted later.
 *
 * The title is the first line; the rest becomes the body. It is a plain note,
 * tagged `capture`, in `inbox/` — the review's first step picks it up from
 * there, and the inbox signal counts it until it is sorted.
 */
import { type Entity, newEntity } from '../../api'

/** Capture folder: deliberately set apart, to be sorted later. */
export const CAPTURE_FOLDER = 'inbox'

/** `null` for an empty capture: there is nothing to keep. */
export function captureNote(
  text: string,
  taken: Iterable<string>,
  now = new Date(),
): Entity | null {
  const raw = text.trim()
  if (!raw) return null
  const [first, ...rest] = raw.split('\n')
  const body = rest.join('\n').trim()
  return {
    ...newEntity('note', first.trim(), taken, CAPTURE_FOLDER, now),
    content: body ? `${body}\n` : '',
    tags: ['capture'],
  }
}
