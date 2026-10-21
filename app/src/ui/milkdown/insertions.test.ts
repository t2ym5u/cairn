import { describe, expect, it } from 'vitest'
import { filter, INSERTIONS } from './insertions'

describe('filtrer', () => {
  it('rend tout quand le filtre est vide', () => {
    expect(filter('')).toHaveLength(INSERTIONS.length)
  })

  it('ignore les accents et la casse', () => {
    // One types « requete » unaccented; the label carries the accent.
    expect(filter('requete').map((i) => i.key)).toContain('hub')
    expect(filter('TITRE').length).toBeGreaterThan(0)
  })

  it('cherche aussi dans les alias', () => {
    expect(filter('todo').map((i) => i.key)).toEqual(['taches'])
  })

  it('rend une liste vide sur un filtre sans correspondance', () => {
    expect(filter('zzzz')).toEqual([])
  })

  it('propose les cellules exécutables avec leur meta', () => {
    const ts = INSERTIONS.find((i) => i.key === 'ts')!
    expect(ts.block).toEqual({ genre: 'code', langage: 'ts', meta: 'run' })
  })
})
