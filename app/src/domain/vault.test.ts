import { describe, expect, it } from 'vitest'
import { fusionner, reconcilierOnglets, without } from './vault'
import type { Entity } from './types'

const note = (id: string, title = id): Entity => ({
  id,
  type: 'note',
  title,
  created: '2026-01-01',
  modified: '2026-01-01',
  content: '',
  links: [],
  tags: [],
})

describe('fusionner', () => {
  it('remplace en conservant la position', () => {
    const list = [note('a'), note('b'), note('c')]
    const r = fusionner(list, note('b', 'B modifié'))
    expect(r.map((e) => e.id)).toEqual(['a', 'b', 'c'])
    expect(r[1].title).toBe('B modifié')
  })

  it('ajoute une entité inconnue', () => {
    expect(fusionner([note('a')], note('b')).map((e) => e.id)).toEqual(['a', 'b'])
  })

  it("ne modifie pas la liste d'origine", () => {
    const list = [note('a')]
    fusionner(list, note('b'))
    expect(list).toHaveLength(1)
  })
})

describe('retirer', () => {
  it('retire par identifiant', () => {
    expect(without([note('a'), note('b')], 'a').map((e) => e.id)).toEqual(['b'])
  })
})

describe('reconcilierOnglets', () => {
  it("laisse l'actif en place tant qu'il existe", () => {
    expect(reconcilierOnglets(['a', 'b'], 'a', ['a', 'b'])).toEqual({
      openIds: ['a', 'b'],
      active: 'a',
    })
  })

  it('ferme les onglets dont la note a disparu', () => {
    expect(reconcilierOnglets(['a', 'b', 'c'], 'b', ['a', 'c'])).toEqual({
      openIds: ['a', 'c'],
      active: 'c',
    })
  })

  it("rend l'actif indéfini quand plus rien ne reste", () => {
    expect(reconcilierOnglets(['a'], 'a', [])).toEqual({ openIds: [], active: undefined })
  })
})
