/**
 * Markdown, reduced to the handful of shapes a word processor models.
 *
 * A `.docx` is not HTML: it has no nesting, no CSS, and a paragraph belongs to
 * exactly one style. So the Markdown is flattened here into a small, closed
 * list of blocks — and the flattening is tested, because it is where meaning
 * gets lost quietly.
 *
 * What is **deliberately dropped**, and why: inline emphasis beyond bold and
 * italic, images, and anything a fence would have run. A document one hands
 * over is read, not executed.
 */

export type Bloc =
  | { genre: 'titre'; niveau: number; texte: string }
  | { genre: 'paragraphe'; texte: string }
  | { genre: 'puce'; texte: string; niveau: number }
  | { genre: 'numero'; texte: string }
  | { genre: 'tache'; texte: string; fait: boolean }
  | { genre: 'citation'; texte: string }
  | { genre: 'code'; texte: string }
  | { genre: 'tableau'; lignes: string[][] }
  | { genre: 'separator' }

const TITRE = /^(#{1,6})\s+(.*)$/
const BULLET = /^(\s*)[-*+]\s+(.*)$/
const TASK = /^\s*[-*+]\s+\[( |x|X)\]\s+(.*)$/
const NUMBER = /^\s*\d+[.)]\s+(.*)$/
const QUOTE = /^\s{0,3}>\s?(.*)$/
const CODE_FENCE = /^\s{0,3}(`{3,}|~{3,})/
const TABLE_ROW = /^\s*\|(.+)\|\s*$/
const TABLE_SEPARATOR = /^\s*\|[\s:|-]+\|\s*$/
const RULE = /^\s{0,3}(-{3,}|\*{3,}|_{3,})\s*$/

/** The callout marker is a label, not a link: it becomes the quote's opening. */
const MARKER = /^\[!(\w+)\]\s*/

const cellules = (ligne: string): string[] =>
  ligne
    .replace(/^\s*\|/, '')
    .replace(/\|\s*$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.replace(/\\\|/g, '|').trim())

/** Splits a note into blocks a word processor can hold. */
export function toBlocks(markdown: string): Bloc[] {
  const lignes = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').split('\n')
  const out: Bloc[] = []
  let cloture: string | null = null
  let code: string[] = []
  let paragraphe: string[] = []

  const flushParagraph = () => {
    const texte = paragraphe.join(' ').trim()
    if (texte) out.push({ genre: 'paragraphe', texte })
    paragraphe = []
  }

  for (let i = 0; i < lignes.length; i++) {
    const ligne = lignes[i]

    const f = ligne.match(CODE_FENCE)
    if (f) {
      if (cloture === null) {
        flushParagraph()
        cloture = f[1][0]
        code = []
      } else if (f[1][0] === cloture) {
        cloture = null
        out.push({ genre: 'code', texte: code.join('\n') })
      }
      continue
    }
    if (cloture !== null) {
      code.push(ligne)
      continue
    }

    if (!ligne.trim()) {
      flushParagraph()
      continue
    }

    if (RULE.test(ligne)) {
      flushParagraph()
      out.push({ genre: 'separator' })
      continue
    }

    const t = ligne.match(TITRE)
    if (t) {
      flushParagraph()
      out.push({ genre: 'titre', niveau: t[1].length, texte: t[2].trim() })
      continue
    }

    // Un tableau : la ligne d'en-tête, son séparateur, puis les lignes.
    if (TABLE_ROW.test(ligne) && TABLE_SEPARATOR.test(lignes[i + 1] ?? '')) {
      flushParagraph()
      const tableRows: string[][] = [cellules(ligne)]
      let j = i + 2
      while (j < lignes.length && TABLE_ROW.test(lignes[j])) {
        tableRows.push(cellules(lignes[j]))
        j++
      }
      out.push({ genre: 'tableau', lignes: tableRows })
      i = j - 1
      continue
    }

    const tache = ligne.match(TASK)
    if (tache) {
      flushParagraph()
      out.push({
        genre: 'tache',
        fait: tache[1].toLowerCase() === 'x',
        texte: tache[2].trim(),
      })
      continue
    }

    const puce = ligne.match(BULLET)
    if (puce) {
      flushParagraph()
      out.push({
        genre: 'puce',
        // Deux espaces par niveau, plafonné : au-delà, Word ne suit plus.
        niveau: Math.min(Math.floor(puce[1].length / 2), 3),
        texte: puce[2].trim(),
      })
      continue
    }

    const numero = ligne.match(NUMBER)
    if (numero) {
      flushParagraph()
      out.push({ genre: 'numero', texte: numero[1].trim() })
      continue
    }

    const citation = ligne.match(QUOTE)
    if (citation) {
      flushParagraph()
      const m = citation[1].match(MARKER)
      out.push({
        genre: 'citation',
        texte: m
          ? `${m[1].toUpperCase()} — ${citation[1].slice(m[0].length)}`
          : citation[1],
      })
      continue
    }

    paragraphe.push(ligne.trim())
  }

  flushParagraph()
  // Une clôture jamais refermée garde quand même son contenu.
  if (cloture !== null && code.length) out.push({ genre: 'code', texte: code.join('\n') })
  return out
}

export interface Fragment {
  texte: string
  gras?: boolean
  italique?: boolean
  mono?: boolean
}

const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|`[^`]+`|\[\[[^\]]+\]\])/g

/** Splits a line into the runs a word processor can style. */
export function toFragments(texte: string): Fragment[] {
  const out: Fragment[] = []
  let dernier = 0
  for (const m of texte.matchAll(INLINE)) {
    if (m.index! > dernier) out.push({ texte: texte.slice(dernier, m.index) })
    const brut = m[0]
    if (brut.startsWith('**') || brut.startsWith('__')) {
      out.push({ texte: brut.slice(2, -2), gras: true })
    } else if (brut.startsWith('`')) {
      out.push({ texte: brut.slice(1, -1), mono: true })
    } else if (brut.startsWith('[[')) {
      // Un wikilink n'est pas cliquable hors du coffre : il reste lisible.
      out.push({ texte: brut.slice(2, -2).split('|').pop()!.trim(), italique: true })
    } else {
      out.push({ texte: brut.slice(1, -1), italique: true })
    }
    dernier = m.index! + brut.length
  }
  if (dernier < texte.length) out.push({ texte: texte.slice(dernier) })
  return out.filter((f) => f.texte !== '')
}
