/**
 * Normalising a note's Markdown when it is saved.
 *
 * **Not Prettier.** Its Markdown parser escapes `[[wikilink]]` and `[!note]`,
 * which is the exact class of damage `ui/milkdown/` exists to repair: a
 * formatter that does not know a construct destroys it. So this one knows
 * ours, and touches nothing it was not asked to.
 *
 * Two boundaries hold everything else up:
 *
 * - **A fenced block is never touched.** Its content is code, and a space at
 *   the end of a line there can be deliberate.
 * - **The frontmatter is never touched.** It is YAML, written by
 *   `frontmatter.ts`, and indentation carries meaning in it.
 *
 * Every rule is reversible by reading the note, and the vault is under Git
 * (ADR-0001) — which is what makes rewriting on save acceptable rather than
 * presumptuous.
 */

export interface FormatRules {
  /** Unify list bullets on `-`. */
  puces: boolean
  /** Strip trailing whitespace, hard line breaks excepted. */
  espacesFinaux: boolean
  /** Collapse runs of blank lines down to one. */
  lignesVides: boolean
  /** One blank line before a heading, one after it. */
  titres: boolean
  /** Exactly one newline at the end of the file. */
  finDeFichier: boolean
}

export const DEFAULT_RULES: FormatRules = {
  puces: true,
  espacesFinaux: true,
  lignesVides: true,
  titres: true,
  finDeFichier: true,
}

const YAML_DELIMITER = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/
const CODE_FENCE = /^\s{0,3}(`{3,}|~{3,})/
const TITRE = /^#{1,6}\s/
const BULLET = /^(\s*)([*+])(\s+)/

/**
 * A hard line break: two or more spaces ending a line that has content **and
 * is followed by a line that has content too**.
 *
 * Markdown's oldest and least visible construct. Stripping it silently would
 * join two lines the author kept apart — but trailing spaces before a blank
 * line separate nothing, and are just dirt.
 */
const TRAILING_SPACE = /\S {2,}$/

const hardBreak = (lignes: string[], i: number): boolean =>
  TRAILING_SPACE.test(lignes[i]) && !!lignes[i + 1]?.trim()

/** Splits the frontmatter off, so no rule can reach it. */
function splitFrontmatter(markdown: string): { header: string; corps: string } {
  const m = markdown.match(YAML_DELIMITER)
  return m
    ? { header: m[0], corps: markdown.slice(m[0].length) }
    : { header: '', corps: markdown }
}

/** Marks each line of the body: inside a fence, or not. */
function outsideFence(lignes: string[]): boolean[] {
  const out: boolean[] = []
  let cloture: string | null = null
  for (const ligne of lignes) {
    const f = ligne.match(CODE_FENCE)
    if (f) {
      // The fence line itself belongs to the fence, opening or closing.
      out.push(false)
      if (cloture === null) cloture = f[1][0]
      else if (f[1][0] === cloture) cloture = null
      continue
    }
    out.push(cloture === null)
  }
  return out
}

export function formatMarkdown(markdown: string, regles: FormatRules = DEFAULT_RULES): string {
  const { header, corps } = splitFrontmatter(markdown)
  let lignes = corps.split('\n')
  const libre = outsideFence(lignes)

  lignes = lignes.map((ligne, i) => {
    if (!libre[i]) return ligne
    let out = ligne
    if (regles.espacesFinaux) {
      out = hardBreak(lignes, i) ? out.replace(/ +$/, '  ') : out.replace(/\s+$/, '')
    }
    if (regles.puces) out = out.replace(BULLET, '$1-$3')
    return out
  })

  if (regles.lignesVides) {
    const gardees: string[] = []
    for (let i = 0; i < lignes.length; i++) {
      const vide = libre[i] && !lignes[i].trim()
      const blankBefore = gardees.length > 0 && !gardees.at(-1)!.trim()
      if (vide && blankBefore && libre[i - 1]) continue
      gardees.push(lignes[i])
    }
    lignes = gardees
  }

  if (regles.titres) {
    const aere: string[] = []
    lignes.forEach((ligne, i) => {
      const isHeading = libre[i] && TITRE.test(ligne)
      if (isHeading && aere.length && aere.at(-1)!.trim()) aere.push('')
      aere.push(ligne)
      if (isHeading) {
        const next = lignes[i + 1]
        if (next?.trim()) aere.push('')
      }
    })
    lignes = aere
  }

  let out = lignes.join('\n')
  if (regles.finDeFichier) out = `${out.replace(/\n+$/, '')}\n`
  // An empty note stays empty: a lone `\n` would be noise in Git.
  if (!out.trim()) out = ''
  return header + out
}
