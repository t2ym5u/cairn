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

export type Block =
  | { genre: 'titre'; level: number; textOf: string }
  | { genre: 'paragraphe'; textOf: string }
  | { genre: 'puce'; textOf: string; level: number }
  | { genre: 'numero'; textOf: string }
  | { genre: 'tache'; textOf: string; fait: boolean }
  | { genre: 'citation'; textOf: string }
  | { genre: 'code'; textOf: string }
  | { genre: 'tableau'; lines: string[][] }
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

const cells = (line: string): string[] =>
  line
    .replace(/^\s*\|/, '')
    .replace(/\|\s*$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.replace(/\\\|/g, '|').trim())

/** Splits a note into blocks a word processor can hold. */
export function toBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').split('\n')
  const out: Block[] = []
  let fence: string | null = null
  let code: string[] = []
  let paragraph: string[] = []

  const flushParagraph = () => {
    const textOf = paragraph.join(' ').trim()
    if (textOf) out.push({ genre: 'paragraphe', textOf })
    paragraph = []
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    const f = line.match(CODE_FENCE)
    if (f) {
      if (fence === null) {
        flushParagraph()
        fence = f[1][0]
        code = []
      } else if (f[1][0] === fence) {
        fence = null
        out.push({ genre: 'code', textOf: code.join('\n') })
      }
      continue
    }
    if (fence !== null) {
      code.push(line)
      continue
    }

    if (!line.trim()) {
      flushParagraph()
      continue
    }

    if (RULE.test(line)) {
      flushParagraph()
      out.push({ genre: 'separator' })
      continue
    }

    const t = line.match(TITRE)
    if (t) {
      flushParagraph()
      out.push({ genre: 'titre', level: t[1].length, textOf: t[2].trim() })
      continue
    }

    // A table: the header row, its separator, then the rows.
    if (TABLE_ROW.test(line) && TABLE_SEPARATOR.test(lines[i + 1] ?? '')) {
      flushParagraph()
      const tableRows: string[][] = [cells(line)]
      let j = i + 2
      while (j < lines.length && TABLE_ROW.test(lines[j])) {
        tableRows.push(cells(lines[j]))
        j++
      }
      out.push({ genre: 'tableau', lines: tableRows })
      i = j - 1
      continue
    }

    const tache = line.match(TASK)
    if (tache) {
      flushParagraph()
      out.push({
        genre: 'tache',
        fait: tache[1].toLowerCase() === 'x',
        textOf: tache[2].trim(),
      })
      continue
    }

    const bullet = line.match(BULLET)
    if (bullet) {
      flushParagraph()
      out.push({
        genre: 'puce',
        // Two spaces per level, capped: beyond that, Word stops following.
        level: Math.min(Math.floor(bullet[1].length / 2), 3),
        textOf: bullet[2].trim(),
      })
      continue
    }

    const number = line.match(NUMBER)
    if (number) {
      flushParagraph()
      out.push({ genre: 'numero', textOf: number[1].trim() })
      continue
    }

    const quote = line.match(QUOTE)
    if (quote) {
      flushParagraph()
      const m = quote[1].match(MARKER)
      out.push({
        genre: 'citation',
        textOf: m
          ? `${m[1].toUpperCase()} — ${quote[1].slice(m[0].length)}`
          : quote[1],
      })
      continue
    }

    paragraph.push(line.trim())
  }

  flushParagraph()
  // A fence never closed keeps its content all the same.
  if (fence !== null && code.length) out.push({ genre: 'code', textOf: code.join('\n') })
  return out
}

export interface Fragment {
  textOf: string
  gras?: boolean
  italique?: boolean
  mono?: boolean
}

const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|`[^`]+`|\[\[[^\]]+\]\])/g

/** Splits a line into the runs a word processor can style. */
export function toFragments(textOf: string): Fragment[] {
  const out: Fragment[] = []
  let latest = 0
  for (const m of textOf.matchAll(INLINE)) {
    if (m.index! > latest) out.push({ textOf: textOf.slice(latest, m.index) })
    const raw = m[0]
    if (raw.startsWith('**') || raw.startsWith('__')) {
      out.push({ textOf: raw.slice(2, -2), gras: true })
    } else if (raw.startsWith('`')) {
      out.push({ textOf: raw.slice(1, -1), mono: true })
    } else if (raw.startsWith('[[')) {
      // A wikilink is not clickable outside the vault: it stays readable.
      out.push({ textOf: raw.slice(2, -2).split('|').pop()!.trim(), italique: true })
    } else {
      out.push({ textOf: raw.slice(1, -1), italique: true })
    }
    latest = m.index! + raw.length
  }
  if (latest < textOf.length) out.push({ textOf: textOf.slice(latest) })
  return out.filter((f) => f.textOf !== '')
}
