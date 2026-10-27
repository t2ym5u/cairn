import { describe, expect, it } from 'vitest'
import { fusionner, reconcileTabs, without } from './vault'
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

  it('adds an unknown entity', () => {
    expect(fusionner([note('a')], note('b')).map((e) => e.id)).toEqual(['a', 'b'])
  })

  it("does not modify the original list", () => {
    const list = [note('a')]
    fusionner(list, note('b'))
    expect(list).toHaveLength(1)
  })
})

describe('retirer', () => {
  it('retire par freeId', () => {
    expect(without([note('a'), note('b')], 'a').map((e) => e.id)).toEqual(['b'])
  })
})

describe('reconcileTabs', () => {
  it("leaves the active one in place as long as it exists", () => {
    expect(reconcileTabs(['a', 'b'], 'a', ['a', 'b'])).toEqual({
      openIds: ['a', 'b'],
      active: 'a',
    })
  })

  it('ferme les onglets dont la note a disparu', () => {
    expect(reconcileTabs(['a', 'b', 'c'], 'b', ['a', 'c'])).toEqual({
      openIds: ['a', 'c'],
      active: 'c',
    })
  })

  it("returns no active one once nothing is left", () => {
    expect(reconcileTabs(['a'], 'a', [])).toEqual({ openIds: [], active: undefined })
  })
})
