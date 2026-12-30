import { describe, expect, it } from 'vitest'
import {
  splitSections,
  foldable,
  visibleSections,
  headingOf,
  outlineOf,
  plainHeading,
  foldsHiding,
} from './outline'

const NOTE = `Préambule.

## Ordre du jour

- un

### Détail

du détail

## Notes

des notes
`

describe('splitSections', () => {
  it('returns the preamble, then one section per heading', () => {
    const s = splitSections(NOTE)
    expect(s.map((x) => x.level)).toEqual([0, 2, 3, 2])
    expect(s.map(headingOf)).toEqual(['', 'Ordre du jour', 'Détail', 'Notes'])
  })

  it('creates no phantom preamble when the note opens on a heading', () => {
    expect(splitSections('## Un\n\ntexte').map((x) => x.level)).toEqual([2])
  })

  it('keeps the content under its heading, the next heading excluded', () => {
    const [, order] = splitSections(NOTE)
    expect(order.corps).toContain('- un')
    expect(order.corps).not.toContain('Détail')
  })

  /**
   * The trap: `# ` inside a code block is not a heading. Without this, a shell
   * comment or a quoted Markdown heading cut the note in two.
   */
  it('ignores hashes inside a fence', () => {
    const note = '## Vrai\n\n```bash\n# pas un titre\n```\n\n## Aussi vrai'
    expect(splitSections(note).map(headingOf)).toEqual(['Vrai', 'Aussi vrai'])
  })

  it('accepts tilde fences, and does not confuse the two kinds', () => {
    const note = '## A\n\n~~~\n# non\n~~~\n\n## B'
    expect(splitSections(note).map(headingOf)).toEqual(['A', 'B'])
  })

  it('gives every section a stable id', () => {
    const a = splitSections(NOTE).map((s) => s.id)
    expect(new Set(a).size).toBe(a.length)
    expect(splitSections(NOTE).map((s) => s.id)).toEqual(a)
  })
})

describe('visibleSections', () => {
  const s = splitSections(NOTE)

  it('shows everything when nothing is folded', () => {
    expect(visibleSections(s, new Set())).toEqual([true, true, true, true])
  })

  it('folding a heading takes its subheadings, not its peers', () => {
    // Fold « Ordre du day » (level 2): « Détail » (3) disappears,
    // « Notes » (2) remainder.
    const folded = new Set([s[1].id])
    expect(visibleSections(s, folded)).toEqual([true, true, false, true])
  })

  it('folding a subheading touches nothing else', () => {
    expect(visibleSections(s, new Set([s[2].id]))).toEqual([true, true, true, true])
  })

  it('a hidden heading does not in turn hide what follows it', () => {
    const note = splitSections('# A\n\n## B\n\n### C\n\n# D')
    // Fold A (1) and B (2): B and C disappear, D comes back.
    const seen = visibleSections(note, new Set([note[0].id, note[1].id]))
    expect(seen).toEqual([true, false, false, true])
  })
})

describe('foldable', () => {
  it('leaves out the preamble: it has no heading to click on', () => {
    expect(foldable(splitSections(NOTE))).toHaveLength(3)
  })
})

describe('the offset', () => {
  /**
   * What this test protects: a code cell rewrites its output at an
   * **absolute** offset in the note. Rendering a section on its own without
   * carrying that offset back would make every cell write in the wrong place.
   */
  it('points at the section’s body in the source', () => {
    for (const s of splitSections(NOTE)) {
      expect(NOTE.slice(s.offsetBy, s.offsetBy + s.corps.length)).toBe(s.corps)
    }
  })

  it('holds too when the note opens on a heading', () => {
    const note = '## Un\n\ndu texte\n\n## Deux\n\nautre\n'
    for (const s of splitSections(note)) {
      expect(note.slice(s.offsetBy, s.offsetBy + s.corps.length)).toBe(s.corps)
    }
  })
})

describe('the starting line', () => {
  it('points at the first line of the body in the source', () => {
    const lines = NOTE.split('\n')
    for (const s of splitSections(NOTE)) {
      const firstOne = s.corps.split('\n')[0]
      expect(lines[s.ligneDebut]).toBe(firstOne)
    }
  })
})

describe('outlineOf', () => {
  const NOTE = `Intro.

# Sujet
## Le **plan**
### Étapes
## Suite
### Étapes
\`\`\`md
## pas un titre
\`\`\`
## Voir [[decisions/coffre|le coffre]]
`

  it('lists the headings with their level and line', () => {
    expect(outlineOf(NOTE).map((e) => [e.level, e.text, e.line])).toEqual([
      [1, 'Sujet', 2],
      [2, 'Le plan', 3],
      [3, 'Étapes', 4],
      [2, 'Suite', 5],
      [3, 'Étapes', 6],
      [2, 'Voir le coffre', 10],
    ])
  })

  it('ranks same-text headings the way an anchor counts them', () => {
    // Two « Étapes »: the second must land on the second, not on the first.
    expect(
      outlineOf(NOTE)
        .filter((e) => e.text === 'Étapes')
        .map((e) => e.nth),
    ).toEqual([0, 1])
  })
})

describe('plainHeading', () => {
  it('names a heading the way the block editor holds it', () => {
    expect(plainHeading('Le *vrai* `plan` ==ici==')).toBe('Le vrai plan ici')
    expect(plainHeading('[lien](https://x) et [[cible]]')).toBe('lien et cible')
    expect(plainHeading('snake_case_name')).toBe('snake_case_name')
  })
})

describe('foldsHiding', () => {
  const sections = splitSections('# A\n## B\n### C\n## D\n')
  const [a, b, c, d] = sections.map((s) => s.id)

  it('names the folded ancestors, nearest first', () => {
    expect(foldsHiding(sections, c, new Set([a, b]))).toEqual([b, a])
  })

  it('leaves the section’s own fold and its siblings’ alone', () => {
    expect(foldsHiding(sections, c, new Set([c, d]))).toEqual([])
    expect(foldsHiding(sections, d, new Set([b]))).toEqual([])
  })
})
