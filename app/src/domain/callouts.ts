/**
 * Callout styles — `> [!note]`, `> [!attention]`, and whatever else one wants.
 *
 * The renderer tags a quote `encadre encadre-<type>` and knows nothing more:
 * the look lives here, and it is **data**, so a user can add a type without
 * touching the code. Styles are emitted as a stylesheet rather than inline
 * attributes, which keeps the rendered HTML identical whatever the palette —
 * and keeps the renderer a pure function of the Markdown.
 *
 * Built-in types come in French and English, aliased onto the same style. The
 * vault stores whichever the user typed, so both have to work: translating the
 * marker would rewrite notes, which ADR-0012 forbids.
 */

export interface Encadre {
  /** The marker, lower case: `note`, `attention`… */
  type: string
  /** CSS colour, or a `var(--…)` reference to a theme token. */
  couleur: string
  /** One character shown before the text. Empty for none. */
  icone: string
}

/**
 * The shipped types.
 *
 * Colours come from the semantic tokens rather than from literals, so a custom
 * palette moves the callouts with it (ADR-0010).
 */
export const ENCADRES_PAR_DEFAUT: Encadre[] = [
  { type: 'note', couleur: 'var(--th-lien)', icone: 'ℹ' },
  { type: 'info', couleur: 'var(--th-lien)', icone: 'ℹ' },
  { type: 'tip', couleur: 'var(--th-succes)', icone: '✱' },
  { type: 'astuce', couleur: 'var(--th-succes)', icone: '✱' },
  { type: 'success', couleur: 'var(--th-succes)', icone: '✓' },
  { type: 'reussite', couleur: 'var(--th-succes)', icone: '✓' },
  { type: 'warning', couleur: 'var(--th-alerte)', icone: '▲' },
  { type: 'attention', couleur: 'var(--th-alerte)', icone: '▲' },
  { type: 'danger', couleur: 'var(--th-erreur)', icone: '✕' },
  { type: 'erreur', couleur: 'var(--th-erreur)', icone: '✕' },
  { type: 'question', couleur: 'var(--th-lien)', icone: '?' },
  { type: 'citation', couleur: 'var(--th-forte)', icone: '❝' },
]

/** A marker is a plain word: anything else would not survive the selector. */
export const TYPE_VALIDE = /^[a-z][a-z0-9-]*$/

/**
 * Merges the user's types over the shipped ones.
 *
 * Same type twice means the user is overriding, not adding — redefining
 * `attention` has to change `attention`, not create a second one that never
 * wins.
 */
export function resoudreEncadres(perso: Encadre[] = []): Encadre[] {
  const par = new Map(ENCADRES_PAR_DEFAUT.map((e) => [e.type, e]))
  for (const e of perso) {
    const type = e.type.trim().toLowerCase()
    if (!TYPE_VALIDE.test(type)) continue
    par.set(type, { ...e, type })
  }
  return [...par.values()]
}

/** Escapes a value destined for a CSS declaration. */
const sain = (v: string) => v.replace(/[\\<>{};"]/g, '').trim()

/**
 * The stylesheet for the resolved types.
 *
 * One rule per type, plus the generic frame shared by all of them — including
 * a type nobody declared, which keeps its quote shape rather than losing its
 * border.
 */
export function cssDesEncadres(encadres: Encadre[]): string {
  const rows = [
    '.prose-note blockquote.encadre{' +
      'border-left-color:var(--encadre-couleur,var(--th-forte));' +
      'background:color-mix(in oklab,var(--encadre-couleur,transparent) 7%,transparent);' +
      'border-radius:0 .375rem .375rem 0;padding:.5rem .75rem;color:inherit}',
    '.prose-note blockquote.encadre > :first-child::before{' +
      "content:var(--encadre-icone,'');" +
      'color:var(--encadre-couleur,inherit);margin-right:.4rem;font-weight:600}',
  ]
  for (const e of encadres) {
    if (!TYPE_VALIDE.test(e.type)) continue
    rows.push(
      `.prose-note blockquote.encadre-${e.type}{` +
        `--encadre-couleur:${sain(e.couleur)};` +
        `--encadre-icone:"${sain(e.icone)}"}`,
    )
  }
  return rows.join('\n')
}
