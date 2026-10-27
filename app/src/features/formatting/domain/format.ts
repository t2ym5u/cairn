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

export interface ReglesFormat {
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

export const REGLES_PAR_DEFAUT: ReglesFormat = {
  puces: true,
  espacesFinaux: true,
  lignesVides: true,
  titres: true,
  finDeFichier: true,
}

const DELIMITEUR_YAML = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/
const CLOTURE = /^\s{0,3}(`{3,}|~{3,})/
const TITRE = /^#{1,6}\s/
const PUCE = /^(\s*)([*+])(\s+)/

/**
 * A hard line break: two or more spaces ending a line that has content **and
 * is followed by a line that has content too**.
 *
 * Markdown's oldest and least visible construct. Stripping it silently would
 * join two lines the author kept apart — but trailing spaces before a blank
 * line separate nothing, and are just dirt.
 */
const FIN_ESPACEE = /\S {2,}$/

const retourDur = (lignes: string[], i: number): boolean =>
  FIN_ESPACEE.test(lignes[i]) && !!lignes[i + 1]?.trim()

/** Splits the frontmatter off, so no rule can reach it. */
function separer(markdown: string): { entete: string; corps: string } {
  const m = markdown.match(DELIMITEUR_YAML)
  return m
    ? { entete: m[0], corps: markdown.slice(m[0].length) }
    : { entete: '', corps: markdown }
}

/** Marks each line of the body: inside a fence, or not. */
function horsCloture(lignes: string[]): boolean[] {
  const out: boolean[] = []
  let cloture: string | null = null
  for (const ligne of lignes) {
    const f = ligne.match(CLOTURE)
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

export function formater(
  markdown: string,
  regles: ReglesFormat = REGLES_PAR_DEFAUT,
): string {
  const { entete, corps } = separer(markdown)
  let lignes = corps.split('\n')
  const libre = horsCloture(lignes)

  lignes = lignes.map((ligne, i) => {
    if (!libre[i]) return ligne
    let out = ligne
    if (regles.espacesFinaux) {
      out = retourDur(lignes, i) ? out.replace(/ +$/, '  ') : out.replace(/\s+$/, '')
    }
    if (regles.puces) out = out.replace(PUCE, '$1-$3')
    return out
  })

  if (regles.lignesVides) {
    const gardees: string[] = []
    for (let i = 0; i < lignes.length; i++) {
      const vide = libre[i] && !lignes[i].trim()
      const videAvant = gardees.length > 0 && !gardees.at(-1)!.trim()
      if (vide && videAvant && libre[i - 1]) continue
      gardees.push(lignes[i])
    }
    lignes = gardees
  }

  if (regles.titres) {
    const aere: string[] = []
    lignes.forEach((ligne, i) => {
      const estTitre = libre[i] && TITRE.test(ligne)
      if (estTitre && aere.length && aere.at(-1)!.trim()) aere.push('')
      aere.push(ligne)
      if (estTitre) {
        const suivante = lignes[i + 1]
        if (suivante !== undefined && suivante.trim()) aere.push('')
      }
    })
    lignes = aere
  }

  let out = lignes.join('\n')
  if (regles.finDeFichier) out = `${out.replace(/\n+$/, '')}\n`
  // Une note vide le reste : `\n` seul serait du bruit dans Git.
  if (!out.trim()) out = ''
  return entete + out
}
