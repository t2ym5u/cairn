/**
 * Contract shared by the index and the interface for search excerpts.
 *
 * It lives in the domain because both sides depend on it: the index writes the
 * markers, the interface reads them. The characters are printable and absent
 * from any ordinary Markdown — preferred over control characters, which debug
 * badly and slip through tooling.
 */
export const MARQUE_DEBUT = '⟦'
export const MARQUE_FIN = '⟧'

const SEPARATEUR = new RegExp(`[${MARQUE_DEBUT}${MARQUE_FIN}]`)

export interface Morceau {
  text: string
  /** True for a passage matching the search. */
  trouve: boolean
}

/** Splits a marked-up excerpt into matched and unmatched parts. */
export const decouperExtrait = (extracted: string): Morceau[] =>
  extracted
    .split(SEPARATEUR)
    .map((text, i) => ({ text, trouve: i % 2 === 1 }))
    .filter((m) => m.text)
