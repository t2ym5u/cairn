import { describe, expect, it } from 'vitest'
import { fusionner, reconcilierOnglets, retirer } from './coffre'
import type { Entity } from './types'

const note = (id: string, title = id): Entity => ({
  id, type: 'note', title, created: '2026-01-01', modified: '2026-01-01',
  content: '', links: [], tags: [],
})

describe('fusionner', () => {
  it('remplace en conservant la position', () => {
    const liste = [note('a'), note('b'), note('c')]
    const r = fusionner(liste, note('b', 'B modifié'))
    expect(r.map((e) => e.id)).toEqual(['a', 'b', 'c'])
    expect(r[1].title).toBe('B modifié')
  })

  it('ajoute une entité inconnue', () => {
    expect(fusionner([note('a')], note('b')).map((e) => e.id)).toEqual(['a', 'b'])
  })

  it('ne modifie pas la liste d\'origine', () => {
    const liste = [note('a')]
    fusionner(liste, note('b'))
    expect(liste).toHaveLength(1)
  })
})

describe('retirer', () => {
  it('retire par identifiant', () => {
    expect(retirer([note('a'), note('b')], 'a').map((e) => e.id)).toEqual(['b'])
  })
})

describe('reconcilierOnglets', () => {
  it('laisse l\'actif en place tant qu\'il existe', () => {
    expect(reconcilierOnglets(['a', 'b'], 'a', ['a', 'b'])).toEqual({
      ouverts: ['a', 'b'], actif: 'a',
    })
  })

  it('ferme les onglets dont la note a disparu', () => {
    expect(reconcilierOnglets(['a', 'b', 'c'], 'b', ['a', 'c'])).toEqual({
      ouverts: ['a', 'c'], actif: 'c',
    })
  })

  it('rend l\'actif indéfini quand plus rien ne reste', () => {
    expect(reconcilierOnglets(['a'], 'a', [])).toEqual({ ouverts: [], actif: undefined })
  })
})
