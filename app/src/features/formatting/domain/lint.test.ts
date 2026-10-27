import { describe, expect, it } from 'vitest'
import { analyser, identifiants, liensMorts } from './lint'

const ctx = { existants: identifiants(['projets/refonte.md', 'notes/x.md']) }
const cles = (md: string) => analyser(md, ctx).map((d) => d.cle)

describe('identifiants', () => {
  it('accepte les deux écritures, avec et sans `.md`', () => {
    const s = identifiants(['notes/x.md'])
    expect(s.has('notes/x')).toBe(true)
    expect(s.has('notes/x.md')).toBe(true)
  })
})

describe('liens', () => {
  it('signale une cible qui n’existe pas', () => {
    const d = analyser('Voir [[notes/absente]].', ctx)
    expect(d).toHaveLength(1)
    expect(d[0]).toMatchObject({
      cle: 'formatting.lint.lienMort',
      gravite: 'alerte',
      ligne: 0,
    })
    expect(d[0].params.cible).toBe('notes/absente')
  })

  it('se tait sur une cible qui existe, dans les deux écritures', () => {
    expect(cles('[[projets/refonte]] et [[notes/x.md]]')).toEqual([])
  })

  it('suit l’alias et l’ancre jusqu’à la vraie cible', () => {
    expect(cles('[[projets/refonte|autre nom]] et [[notes/x#section]]')).toEqual([])
  })

  it('signale un lien vide', () => {
    expect(cles('[[  ]]')).toEqual(['formatting.lint.lienVide'])
  })

  /**
   * Un `[[…]]` dans un exemple de code est un exemple, pas un lien. Le
   * signaler apprendrait à l'auteur à ignorer la liste — c'est ainsi qu'un
   * linteur meurt.
   */
  it('ignore ce qui est dans une clôture', () => {
    expect(cles('```md\n[[notes/absente]]\n```\n')).toEqual([])
  })

  it('ne lit pas le frontmatter', () => {
    expect(cles('---\nprojet: "[[notes/absente]]"\n---\ndu texte\n')).toEqual([])
  })
})

describe('titres', () => {
  it('signale un niveau sauté', () => {
    const d = analyser('# Un\n\n### Trois\n', ctx)
    expect(d.map((x) => x.cle)).toEqual(['formatting.lint.niveauSaute'])
    expect(d[0].params).toEqual({ de: 1, a: 3 })
  })

  it('accepte une descente d’un niveau, et toute remontée', () => {
    expect(cles('# Un\n## Deux\n### Trois\n# Autre\n')).toEqual([])
  })

  it('signale deux titres identiques, et dit où était le premier', () => {
    const d = analyser('## Notes\n\ndu texte\n\n## notes\n', ctx)
    expect(d.map((x) => x.cle)).toEqual(['formatting.lint.titreEnDouble'])
    expect(d[0].params.ligne).toBe(1)
  })
})

describe('tâches', () => {
  it('signale une case à cocher sans texte', () => {
    expect(cles('- [ ] \n- [x] faite\n')).toEqual(['formatting.lint.tacheVide'])
  })
})

describe('les numéros de ligne', () => {
  /** Un diagnostic qui pointe la mauvaise ligne est pire que pas de diagnostic. */
  it('restent ceux de la note, frontmatter compris', () => {
    const md = '---\ntitre: Un\n---\ndu texte\n\n[[notes/absente]]\n'
    expect(analyser(md, ctx)[0].ligne).toBe(5)
    expect(md.split('\n')[5]).toBe('[[notes/absente]]')
  })
})

describe('liensMorts', () => {
  it('rend les cibles manquantes, sans doublon', () => {
    expect(liensMorts('[[a]] [[a]] [[notes/x]]', ctx.existants)).toEqual(['a'])
  })
})
