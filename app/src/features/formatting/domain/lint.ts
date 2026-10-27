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
import { extractLinks } from '../../../domain/frontmatter'

export type Severity = 'alerte' | 'information'

export interface Diagnostic {
  /** 0-based line in the note, or `null` when it concerns the note as a whole. */
  line: number | null
  gravite: Severity
  /** `formatting.lint.<rule>`, resolved by the interface. */
  cle: string
  params: Record<string, string | number>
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
      const textOf = t[2].trim().toLowerCase()

      // A level skipped breaks the outline — and the table of contents any
      // reader builds in their head.
      if (lastLevel && level > lastLevel + 1) {
        out.push({
          line: i,
          gravite: 'information',
          cle: 'formatting.lint.skippedLevel',
          params: { de: lastLevel, a: level },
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
          params: { titre: t[2].trim(), line: seenHeadings.get(textOf)! + 1 },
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
        })
      } else if (!ctx.existing.has(c)) {
        out.push({
          line: i,
          gravite: 'alerte',
          cle: 'formatting.lint.deadLink',
          params: { target: c },
        })
      }
    }
  })

  return out
}

/** Builds the set a lint pass compares against, both spellings accepted. */
export function idList(ids: string[]): Set<string> {
  const out = new Set<string>()
  for (const id of ids) {
    out.add(id)
    out.add(id.replace(/\.md$/i, ''))
  }
  return out
}

/** Targets a note points at that do not exist. Used by the vault-wide report. */
export const deadLinks = (markdown: string, existing: Set<string>): string[] =>
  extractLinks(markdown)
    .map(target)
    .filter((c) => c && !existing.has(c))
