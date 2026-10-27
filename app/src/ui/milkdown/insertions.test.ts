import { describe, expect, it } from 'vitest'
import { filter, INSERTIONS } from './insertions'

describe('filtrer', () => {
  it('returns everything when the filter is empty', () => {
    expect(filter('')).toHaveLength(INSERTIONS.length)
  })

  it('ignores accents and case', () => {
    // One types « requete » unaccented; the label carries the accent.
    expect(filter('requete').map((i) => i.key)).toContain('hub')
    expect(filter('TITRE').length).toBeGreaterThan(0)
  })

  it('searches the aliases too', () => {
    expect(filter('todo').map((i) => i.key)).toEqual(['taches'])
  })

  it('returns an empty list for a filter with no match', () => {
    expect(filter('zzzz')).toEqual([])
  })

  it('offers the runnable cells with their meta', () => {
    const ts = INSERTIONS.find((i) => i.key === 'ts')!
    expect(ts.block).toEqual({ genre: 'code', langage: 'ts', meta: 'run' })
  })
})
