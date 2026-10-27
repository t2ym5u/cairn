/**
 * Splitting a note into foldable sections.
 *
 * Folding happens on the **source**, not on the rendered HTML: a section runs
 * from its heading to the next heading, and that boundary is only unambiguous
 * in Markdown. Walking the HTML would mean reconstructing the nesting from
 * `<h2>`/`<h3>` siblings, and would break the moment a block — a `hub` fence,
 * a code cell — sits between two headings.
 *
 * The result is **flat**, not a tree: a section carries its own content only,
 * and a folded section hides the sections that follow it with a deeper level.
 * Flat keeps rendering a single loop, and behaves exactly like nesting.
 */

/** ATX headings only. Setext (`===` underlines) are not used by this product. */
const TITRE = /^(#{1,6})\s+(.*)$/

/** A fence opening or closing. Headings inside one are code, not structure. */
const CLOTURE = /^\s{0,3}(`{3,}|~{3,})/

export interface SectionNote {
  /** Stable across renders: the heading's line number. */
  id: string
  /** 1 to 6. **Zero** for the text before the first heading. */
  level: number
  /** The raw heading line, Markdown included. Empty for the preamble. */
  entete: string
  /** Everything under the heading, up to the next heading of any level. */
  corps: string
  /**
   * Character offset of `corps` within the source.
   *
   * Indispensable, not decorative: a code cell writes its output back at an
   * **absolute** offset in the note. Rendering a section in isolation without
   * carrying this shift would make every cell rewrite the wrong place.
   */
  decalage: number
  /**
   * 0-based line at which `corps` begins.
   *
   * The renderer tags a checkbox with the line **within the string it was
   * given**; the preview renders section by section, so it adds this back to
   * get the line in the note.
   */
  ligneDebut: number
}

/**
 * Splits a note into sections.
 *
 * The text before the first heading becomes a level-0 section, which is never
 * foldable: there is no heading to click on.
 */
export function decouperSections(markdown: string): SectionNote[] {
  const lignes = markdown.split('\n')
  const sections: SectionNote[] = []
  let courante: SectionNote = {
    id: 'preambule',
    level: 0,
    entete: '',
    corps: '',
    decalage: 0,
    ligneDebut: 0,
  }
  const corps: string[] = []
  let cloture: string | null = null
  /** Offset of the line being read; `+ 1` for the newline `split` removed. */
  let offset = 0
  let debutCorps = 0
  let ligneCorps = 0

  const fermer = () => {
    courante.corps = corps.join('\n')
    courante.decalage = debutCorps
    courante.ligneDebut = ligneCorps
    corps.length = 0
    // Un préambule vide n'existe pas : une note qui commence par un titre
    // n'a pas à gagner une section fantôme.
    if (courante.level > 0 || courante.corps.trim()) sections.push(courante)
  }

  lignes.forEach((ligne, i) => {
    const debutLigne = offset
    offset += ligne.length + 1
    if (!corps.length) {
      debutCorps = debutLigne
      ligneCorps = i
    }
    const f = ligne.match(CLOTURE)
    if (f) {
      if (cloture === null) cloture = f[1][0]
      else if (f[1][0] === cloture) cloture = null
      corps.push(ligne)
      return
    }
    if (cloture !== null) {
      corps.push(ligne)
      return
    }

    const m = ligne.match(TITRE)
    if (!m) {
      corps.push(ligne)
      return
    }
    fermer()
    courante = {
      id: `l${i}`,
      level: m[1].length,
      entete: ligne,
      corps: '',
      decalage: debutLigne + ligne.length + 1,
      ligneDebut: i + 1,
    }
    debutCorps = courante.decalage
    ligneCorps = i + 1
  })
  fermer()

  return sections
}

/**
 * Which sections to show, given the folded ones.
 *
 * A section is hidden when **any** section above it, at a shallower level, is
 * folded — folding a `##` takes its `###` with it, which is the whole point.
 */
export function sectionsVisibles(
  sections: SectionNote[],
  plies: ReadonlySet<string>,
): boolean[] {
  /** The level of the shallowest fold currently in effect, or null. */
  let masqueDepuis: number | null = null

  return sections.map((s) => {
    if (masqueDepuis !== null && s.level > masqueDepuis) return false
    masqueDepuis = plies.has(s.id) ? s.level : null
    return true
  })
}

/** The heading text, stripped of its `#` marks — for a title attribute. */
export const titreDe = (s: SectionNote): string => s.entete.replace(TITRE, '$2').trim()

/** Every foldable section. The preamble has no heading to click. */
export const pliables = (sections: SectionNote[]): SectionNote[] =>
  sections.filter((s) => s.level > 0)
