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
const CODE_FENCE = /^\s{0,3}(`{3,}|~{3,})/

export interface NoteSection {
  /** Stable across renders: the heading's line number. */
  id: string
  /** 1 to 6. **Zero** for the text before the first heading. */
  level: number
  /** The raw heading line, Markdown included. Empty for the preamble. */
  header: string
  /** Everything under the heading, up to the next heading of any level. */
  corps: string
  /**
   * Character offset of `corps` within the source.
   *
   * Indispensable, not decorative: a code cell writes its output back at an
   * **absolute** offset in the note. Rendering a section in isolation without
   * carrying this shift would make every cell rewrite the wrong place.
   */
  offsetBy: number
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
export function splitSections(markdown: string): NoteSection[] {
  const lines = markdown.split('\n')
  const sections: NoteSection[] = []
  let currentOne: NoteSection = {
    id: 'preamble',
    level: 0,
    header: '',
    corps: '',
    offsetBy: 0,
    ligneDebut: 0,
  }
  const corps: string[] = []
  let fence: string | null = null
  /** Offset of the line being read; `+ 1` for the newline `split` removed. */
  let offset = 0
  let bodyStart = 0
  let bodyLine = 0

  const close = () => {
    currentOne.corps = corps.join('\n')
    currentOne.offsetBy = bodyStart
    currentOne.ligneDebut = bodyLine
    corps.length = 0
    // An empty preamble does not exist: a note that opens on a heading
    // has no business gaining a phantom section.
    if (currentOne.level > 0 || currentOne.corps.trim()) sections.push(currentOne)
  }

  lines.forEach((line, i) => {
    const lineStart = offset
    offset += line.length + 1
    if (!corps.length) {
      bodyStart = lineStart
      bodyLine = i
    }
    const f = line.match(CODE_FENCE)
    if (f) {
      if (fence === null) fence = f[1][0]
      else if (f[1][0] === fence) fence = null
      corps.push(line)
      return
    }
    if (fence !== null) {
      corps.push(line)
      return
    }

    const m = line.match(TITRE)
    if (!m) {
      corps.push(line)
      return
    }
    close()
    currentOne = {
      id: `l${i}`,
      level: m[1].length,
      header: line,
      corps: '',
      offsetBy: lineStart + line.length + 1,
      ligneDebut: i + 1,
    }
    bodyStart = currentOne.offsetBy
    bodyLine = i + 1
  })
  close()

  return sections
}

/**
 * Which sections to show, given the folded ones.
 *
 * A section is hidden when **any** section above it, at a shallower level, is
 * folded — folding a `##` takes its `###` with it, which is the whole point.
 */
export function visibleSections(
  sections: NoteSection[],
  foldedIds: ReadonlySet<string>,
): boolean[] {
  /** The level of the shallowest fold currently in effect, or null. */
  let hiddenFrom: number | null = null

  return sections.map((s) => {
    if (hiddenFrom !== null && s.level > hiddenFrom) return false
    hiddenFrom = foldedIds.has(s.id) ? s.level : null
    return true
  })
}

/** The heading text, stripped of its `#` marks — for a title attribute. */
export const headingOf = (s: NoteSection): string => s.header.replace(TITRE, '$2').trim()

/** Every foldable section. The preamble has no heading to click. */
export const foldable = (sections: NoteSection[]): NoteSection[] =>
  sections.filter((s) => s.level > 0)

/* ---------------------------------------------------------------- the plan */

/** One heading of the note, as the right-hand panel lists it. */
export interface OutlineEntry {
  /** The section's id, so the preview can unfold and scroll to it. */
  id: string
  level: number
  /** What one reads: the heading stripped of its inline Markdown. */
  text: string
  /** Rank among the headings with the same text, as `Anchor` counts it. */
  nth: number
  /** 0-based line of the heading, for the source editor. */
  line: number
}

/**
 * A heading as the block editor holds it: inline marks gone.
 *
 * `findAnchor` compares against ProseMirror's `textContent`, where `**plan**`
 * is `plan` and `[[cible|alias]]` is `alias`. Matching on the raw line would
 * miss every heading that carries a mark — so the plan names headings the way
 * the editor it jumps into does.
 */
export const plainHeading = (raw: string): string =>
  raw
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|==|~~|`)/g, '')
    .replace(/(^|\W)[*_](\S(?:.*?\S)?)[*_](?=\W|$)/g, '$1$2')
    .trim()

/** The note's headings, in order. */
export function outlineOf(markdown: string): OutlineEntry[] {
  const seen = new Map<string, number>()
  return splitSections(markdown)
    .filter((s) => s.level > 0)
    .map((s) => {
      const text = plainHeading(headingOf(s))
      const key = text.toLowerCase()
      const nth = seen.get(key) ?? 0
      seen.set(key, nth + 1)
      return { id: s.id, level: s.level, text, nth, line: s.ligneDebut - 1 }
    })
}

/**
 * The folds that hide a section: every folded ancestor above it.
 *
 * Going to a heading the reader folded away must show it, but only it —
 * unfolding the whole note would undo every other fold for one click. The
 * section's own fold is left alone: its heading stays visible either way.
 */
export function foldsHiding(
  sections: NoteSection[],
  id: string,
  folded: ReadonlySet<string>,
): string[] {
  const at = sections.findIndex((s) => s.id === id)
  if (at < 0) return []
  const out: string[] = []
  let level = sections[at].level
  for (let i = at - 1; i >= 0 && level > 1; i--) {
    const s = sections[i]
    if (s.level === 0 || s.level >= level) continue
    if (folded.has(s.id)) out.push(s.id)
    level = s.level
  }
  return out
}
