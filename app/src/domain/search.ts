/**
 * Contract shared by the index and the interface for search excerpts.
 *
 * It lives in the domain because both sides depend on it: the index writes the
 * markers, the interface reads them. The characters are printable and absent
 * from any ordinary Markdown — preferred over control characters, which debug
 * badly and slip through tooling.
 */
export const START_MARK = '⟦'
export const END_MARK = '⟧'

const SEPARATOR = new RegExp(`[${START_MARK}${END_MARK}]`)

export interface Chunk {
  text: string
  /** True for a passage matching the search. */
  trouve: boolean
}

/** Splits a marked-up excerpt into matched and unmatched parts. */
export const cutExcerpt = (extracted: string): Chunk[] =>
  extracted
    .split(SEPARATOR)
    .map((text, i) => ({ text, trouve: i % 2 === 1 }))
    .filter((m) => m.text)
