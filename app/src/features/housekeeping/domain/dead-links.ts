/**
 * The links that point nowhere, across the whole vault.
 *
 * The linter flags them in the note that is open, which is where one fixes
 * them — but only there. A note renamed outside Cairn, or deleted two years
 * ago, leaves links behind in notes nobody reopens. The report gathers them by
 * target, most cited first: « 11 links to the same vanished note » is one
 * thing to decide, not eleven.
 */
import { type Entity, extractLinks, isTemplate } from '../../api'

export interface DeadTarget {
  /** As written in the links, without `.md`. */
  target: string
  /** The notes holding at least one link to it, by title. */
  sources: { id: string; title: string }[]
}

export interface DeadLinkReport {
  /** Dead links counted once per note and target. */
  total: number
  targets: DeadTarget[]
}

/** Fenced blocks and inline code: a `[[…]]` in a code sample is not a link. */
const FENCE = /^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm
const INLINE_CODE = /`[^`\n]*`/g

const withoutMd = (path: string) => path.replace(/\.md$/i, '')
const baseName = (path: string) => withoutMd(path).split('/').pop() ?? path

/**
 * A target with another extension than `.md` names an attachment
 * (`![[schema.png]]`), which this report cannot see: attachments are not
 * notes. Left alone rather than flagged by mistake.
 */
const isAttachment = (target: string) => /\.[a-z0-9]{1,5}$/i.test(withoutMd(target))

/**
 * Builds the report.
 *
 * A link is alive if it names a note by its path (`projets/refonte`) or by
 * its file name (`refonte`), as Obsidian resolves it. Templates are skipped:
 * their links are placeholders, filled in when the note is made.
 */
export function deadLinkReport(entities: Entity[]): DeadLinkReport {
  const paths = new Set(entities.map((e) => withoutMd(e.id)))
  const names = new Set(entities.map((e) => baseName(e.id)))
  const byTarget = new Map<string, DeadTarget>()
  let total = 0

  for (const e of entities) {
    if (isTemplate(e.id)) continue
    const prose = e.content.replace(FENCE, '').replace(INLINE_CODE, '')
    for (const link of extractLinks(prose)) {
      const target = withoutMd(link)
      if (!target || isAttachment(target)) continue
      if (paths.has(target) || names.has(target)) continue
      total++
      const entry = byTarget.get(target) ?? { target, sources: [] }
      entry.sources.push({ id: e.id, title: e.title })
      byTarget.set(target, entry)
    }
  }

  const targets = [...byTarget.values()].sort(
    (a, b) => b.sources.length - a.sources.length || a.target.localeCompare(b.target),
  )
  return { total, targets }
}
