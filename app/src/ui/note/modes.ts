/** The three ways a note is shown: read, edited by blocks, edited as source. */
export type Mode = 'apercu' | 'edition' | 'source'

export const MODES: { key: Mode; label: string }[] = [
  { key: 'apercu', label: 'noteView.apercu' },
  { key: 'edition', label: 'noteView.edition' },
  { key: 'source', label: 'noteView.source' },
]
