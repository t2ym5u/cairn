/**
 * What is worth telling the author about a note — without touching it.
 *
 * The split from `format.ts` is the point: formatting fixes what has one
 * obvious right answer, linting reports what only the author can decide. A
 * dangling wikilink may mean « I have not written that note yet » as easily as
 * « I made a typo », and a tool that resolved it alone would be wrong half the
 * time.
 *
 * Diagnostics carry a **translation key**, never a sentence: the domain learns
 * no language (ADR-0012).
 */
import { extractLinks } from '../../api'

export type Severity = 'alerte' | 'information'

/**
 * How to find the spot again, **without a line number**.
 *
 * A line number only means something in the source editor. In the block
 * editor there are no lines at all, and that is the mode one switches to in
 * order to fix what the linter reports — so the diagnostic has to name what
 * it saw, not where it sat.
 *
 * `link` rather than the raw `[[…]]` text on purpose: the block editor holds
 * a wikilink as a node of its own, whose brackets exist nowhere in the
 * document.
 */
export type Anchor =
  | { kind: 'link'; target: string }
  /** `nth` counts from 0 among the headings carrying the same text. */
  | { kind: 'heading'; text: string; nth: number }
  | { kind: 'none' }

export interface Diagnostic {
  /** 0-based line in the note, or `null` when it concerns the note as a whole. */
  line: number | null
  gravite: Severity
  /** `formatting.lint.<rule>`, resolved by the interface. */
  cle: string
  params: Record<string, string | number>
  /** What to look for to land on it, in whichever editor is open. */
  anchor: Anchor
}

const CODE_FENCE = /^\s{0,3}(`{3,}|~{3,})/
const TITRE = /^(#{1,6})\s+(.*)$/
const EMPTY_TASK = /^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]\s*$/
const WIKILINK = /\[\[([^\]|#\n]+)(?:[#|][^\]\n]*)?\]\]/g

const YAML_DELIMITER = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/

/** Normalises a link target the way the vault stores identifiers. */
const target = (link: string) => link.trim().replace(/\.md$/i, '')

export interface LintContext {
  /** Identifiers that exist in the vault, with or without `.md`. */
  existing: Set<string>
}

/**
 * Walks a note and reports.
 *
 * Fenced blocks are skipped entirely: a `[[…]]` in a code sample is an
 * example, not a link, and reporting it would train the author to ignore the
 * list — which is how a linter dies.
 */
export function parse(markdown: string, ctx: LintContext): Diagnostic[] {
  const out: Diagnostic[] = []
  const corps = markdown.replace(YAML_DELIMITER, (m) =>
    '\n'.repeat(m.split('\n').length - 1),
  )
  const lines = corps.split('\n')

  let fence: string | null = null
  let lastLevel = 0
  const seenHeadings = new Map<string, number>()
  // How many headings already carried this text. A duplicate must send one to
  // the **second** heading, not back to the first — which is the one the
  // message is already pointing at by its line.
  const occurrences = new Map<string, number>()

  lines.forEach((line, i) => {
    const f = line.match(CODE_FENCE)
    if (f) {
      if (fence === null) fence = f[1][0]
      else if (f[1][0] === fence) fence = null
      return
    }
    if (fence !== null) return

    const t = line.match(TITRE)
    if (t) {
      const level = t[1].length
      const titre = t[2].trim()
      const textOf = titre.toLowerCase()
      const nth = occurrences.get(textOf) ?? 0
      occurrences.set(textOf, nth + 1)
      const anchor: Anchor = { kind: 'heading', text: titre, nth }

      // A level skipped breaks the outline — and the table of contents any
      // reader builds in their head.
      if (lastLevel && level > lastLevel + 1) {
        out.push({
          line: i,
          gravite: 'information',
          cle: 'formatting.lint.skippedLevel',
          params: { de: lastLevel, a: level },
          anchor,
        })
      }
      lastLevel = level

      // Two identical headings make two identical anchors: a link to either
      // lands on the first, always.
      if (textOf && seenHeadings.has(textOf)) {
        out.push({
          line: i,
          gravite: 'information',
          cle: 'formatting.lint.duplicateHeading',
          params: { titre, line: seenHeadings.get(textOf)! + 1 },
          anchor,
        })
      } else if (textOf) {
        seenHeadings.set(textOf, i)
      }
      return
    }

    if (EMPTY_TASK.test(line)) {
      out.push({
        line: i,
        gravite: 'information',
        cle: 'formatting.lint.emptyTask',
        params: {},
        // An empty box has nothing to search for; the line number is all
        // there is, and only the source editor can use it.
        anchor: { kind: 'none' },
      })
    }

    for (const m of line.matchAll(WIKILINK)) {
      const c = target(m[1])
      if (!c) {
        out.push({
          line: i,
          gravite: 'alerte',
          cle: 'formatting.lint.emptyLink',
          params: {},
          anchor: { kind: 'link', target: '' },
        })
      } else if (!ctx.existing.has(c) && !isAttachment(c)) {
        out.push({
          line: i,
          gravite: 'alerte',
          cle: 'formatting.lint.deadLink',
          params: { target: c },
          anchor: { kind: 'link', target: c },
        })
      }
    }
  })

  return out
}

/**
 * Builds the set a lint pass compares against: each note by its path, with or
 * without `.md`, and by its file name alone — `[[refonte]]` is how Obsidian
 * writes a link to `projets/refonte.md`, and flagging it as dead was wrong.
 */
export function idList(ids: string[]): Set<string> {
  const out = new Set<string>()
  for (const id of ids) {
    const path = id.replace(/\.md$/i, '')
    out.add(id)
    out.add(path)
    out.add(path.split('/').pop() ?? path)
  }
  return out
}

/**
 * Another extension than `.md` names an attachment (`![[schema.png]]`), which
 * the list of notes cannot vouch for: left alone rather than flagged.
 */
const isAttachment = (c: string) => /\.[a-z0-9]{1,5}$/i.test(c)

/** Targets a note points at that do not exist. Used by the vault-wide report. */
export const deadLinks = (markdown: string, existing: Set<string>): string[] =>
  extractLinks(markdown)
    .map(target)
    .filter((c) => c && !existing.has(c) && !isAttachment(c))
