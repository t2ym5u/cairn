import { describe, expect, it } from 'vitest'
import { interpolate } from '../../../domain/i18n'
import en from '../i18n/en'
import fr from '../i18n/fr'
import { parse, idList, deadLinks } from './lint'

const ctx = { existing: idList(['projets/refonte.md', 'notes/x.md']) }
const cles = (md: string) => parse(md, ctx).map((d) => d.cle)

describe('identifiants', () => {
  it('accepts both spellings, with and without `.md`', () => {
    const s = idList(['notes/x.md'])
    expect(s.has('notes/x')).toBe(true)
    expect(s.has('notes/x.md')).toBe(true)
  })
})

describe('liens', () => {
  it('flags a target that does not exist', () => {
    const d = parse('Voir [[notes/absente]].', ctx)
    expect(d).toHaveLength(1)
    expect(d[0]).toMatchObject({
      cle: 'formatting.lint.deadLink',
      gravite: 'alerte',
      line: 0,
    })
    expect(d[0].params.target).toBe('notes/absente')
  })

  it('stays quiet about a target that exists, in both spellings', () => {
    expect(cles('[[projets/refonte]] et [[notes/x.md]]')).toEqual([])
  })

  it('follows the alias and the anchor through to the real target', () => {
    expect(cles('[[projets/refonte|autre nom]] et [[notes/x#section]]')).toEqual([])
  })

  it('flags an empty link', () => {
    expect(cles('[[  ]]')).toEqual(['formatting.lint.emptyLink'])
  })

  /**
   * A `[[…]]` in a code example is an example, not a link. Flagging it would
   * teach the author to ignore the list — which is how a linter dies.
   */
  it('ignores what is inside a fence', () => {
    expect(cles('```md\n[[notes/absente]]\n```\n')).toEqual([])
  })

  it('does not read the frontmatter', () => {
    expect(cles('---\nprojet: "[[notes/absente]]"\n---\ndu texte\n')).toEqual([])
  })
})

describe('titres', () => {
  it('flags a skipped level', () => {
    const d = parse('# Un\n\n### Trois\n', ctx)
    expect(d.map((x) => x.cle)).toEqual(['formatting.lint.skippedLevel'])
    expect(d[0].params).toEqual({ de: 1, a: 3 })
  })

  it('accepts a one-level descent, and any ascent', () => {
    expect(cles('# Un\n## Deux\n### Trois\n# Autre\n')).toEqual([])
  })

  it('flags two identical headings, and says where the first one was', () => {
    const d = parse('## Notes\n\ndu texte\n\n## notes\n', ctx)
    expect(d.map((x) => x.cle)).toEqual(['formatting.lint.duplicateHeading'])
    expect(d[0].params.line).toBe(1)
  })
})

describe('tâches', () => {
  it('flags a checkbox with no text', () => {
    expect(cles('- [ ] \n- [x] faite\n')).toEqual(['formatting.lint.emptyTask'])
  })
})

describe('the line numbers', () => {
  /** A diagnostic pointing at the wrong line is worse than no diagnostic. */
  it('stay the note’s own, frontmatter included', () => {
    const md = '---\ntitre: Un\n---\ndu texte\n\n[[notes/absente]]\n'
    expect(parse(md, ctx)[0].line).toBe(5)
    expect(md.split('\n')[5]).toBe('[[notes/absente]]')
  })
})

describe('a note named by its file name', () => {
  it('is not a dead link: Obsidian writes [[refonte]] for projets/refonte.md', () => {
    expect(cles('Voir [[refonte]].')).not.toContain('formatting.lint.deadLink')
  })

  it('leaves attachments alone: the list of notes cannot vouch for them', () => {
    expect(cles('![[schema.png]]')).not.toContain('formatting.lint.deadLink')
  })
})

describe('deadLinks', () => {
  it('returns the missing targets, without duplicates', () => {
    expect(deadLinks('[[a]] [[a]] [[notes/x]]', ctx.existing)).toEqual(['a'])
  })
})

describe('the anchors', () => {
  /**
   * A line number means nothing in the block editor, which is the mode one
   * switches to in order to fix what is reported. The anchor is what survives
   * the crossing.
   */
  it('name the link rather than the line', () => {
    expect(parse('Voir [[notes/absente]].', ctx)[0].anchor).toEqual({
      kind: 'link',
      target: 'notes/absente',
    })
  })

  it('send a duplicate heading to the second one, not back to the first', () => {
    const d = parse('## Notes\n\ndu texte\n\n## notes\n', ctx)
    expect(d[0].anchor).toEqual({ kind: 'heading', text: 'notes', nth: 1 })
  })

  it('admit having nothing to point at', () => {
    expect(parse('- [ ] \n', ctx)[0].anchor).toEqual({ kind: 'none' })
  })
})

describe('the messages', () => {
  /**
   * The guard that was missing. Both catalogues said `{cible}` where the
   * diagnostic carried `target`, so the dead link was reported **without
   * naming the note it pointed at** — the one thing the message was for.
   */
  it('leave no placeholder unfilled, in either language', () => {
    const md = [
      '# Un',
      '',
      '### Trois',
      '',
      'Voir [[notes/absente]] et [[  ]].',
      '',
      '### trois',
      '',
      '- [ ] ',
    ].join('\n')
    const diagnostics = parse(md, ctx)
    expect(diagnostics.length).toBeGreaterThan(3)
    for (const catalogue of [fr, en]) {
      for (const d of diagnostics) {
        expect(interpolate(catalogue[d.cle]!, d.params)).not.toMatch(/[{}]/)
      }
    }
  })
})
