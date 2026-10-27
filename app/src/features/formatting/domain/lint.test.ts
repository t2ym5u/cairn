import { describe, expect, it } from 'vitest'
import { analyser, identifiants, deadLinks } from './lint'

const ctx = { existants: identifiants(['projets/refonte.md', 'notes/x.md']) }
const cles = (md: string) => analyser(md, ctx).map((d) => d.cle)

describe('identifiants', () => {
  it('accepts both spellings, with and without `.md`', () => {
    const s = identifiants(['notes/x.md'])
    expect(s.has('notes/x')).toBe(true)
    expect(s.has('notes/x.md')).toBe(true)
  })
})

describe('liens', () => {
  it('flags a target that does not exist', () => {
    const d = analyser('Voir [[notes/absente]].', ctx)
    expect(d).toHaveLength(1)
    expect(d[0]).toMatchObject({
      cle: 'formatting.lint.lienMort',
      gravite: 'alerte',
      ligne: 0,
    })
    expect(d[0].params.cible).toBe('notes/absente')
  })

  it('stays quiet about a target that exists, in both spellings', () => {
    expect(cles('[[projets/refonte]] et [[notes/x.md]]')).toEqual([])
  })

  it('follows the alias and the anchor through to the real target', () => {
    expect(cles('[[projets/refonte|autre nom]] et [[notes/x#section]]')).toEqual([])
  })

  it('signale un lien vide', () => {
    expect(cles('[[  ]]')).toEqual(['formatting.lint.lienVide'])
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
    const d = analyser('# Un\n\n### Trois\n', ctx)
    expect(d.map((x) => x.cle)).toEqual(['formatting.lint.niveauSaute'])
    expect(d[0].params).toEqual({ de: 1, a: 3 })
  })

  it('accepts a one-level descent, and any ascent', () => {
    expect(cles('# Un\n## Deux\n### Trois\n# Autre\n')).toEqual([])
  })

  it('flags two identical headings, and says where the first one was', () => {
    const d = analyser('## Notes\n\ndu texte\n\n## notes\n', ctx)
    expect(d.map((x) => x.cle)).toEqual(['formatting.lint.titreEnDouble'])
    expect(d[0].params.ligne).toBe(1)
  })
})

describe('tâches', () => {
  it('flags a checkbox with no text', () => {
    expect(cles('- [ ] \n- [x] faite\n')).toEqual(['formatting.lint.tacheVide'])
  })
})

describe('the line numbers', () => {
  /** A diagnostic pointing at the wrong line is worse than no diagnostic. */
  it('restent ceux de la note, frontmatter compris', () => {
    const md = '---\ntitre: Un\n---\ndu texte\n\n[[notes/absente]]\n'
    expect(analyser(md, ctx)[0].ligne).toBe(5)
    expect(md.split('\n')[5]).toBe('[[notes/absente]]')
  })
})

describe('deadLinks', () => {
  it('rend les cibles manquantes, sans doublon', () => {
    expect(deadLinks('[[a]] [[a]] [[notes/x]]', ctx.existants)).toEqual(['a'])
  })
})
