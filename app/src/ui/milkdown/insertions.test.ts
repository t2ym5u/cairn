import { describe, expect, it } from 'vitest'
import { filtrer, INSERTIONS } from './insertions'

describe('filtrer', () => {
  it('rend tout quand le filtre est vide', () => {
    expect(filtrer('')).toHaveLength(INSERTIONS.length)
  })

  it('ignore les accents et la casse', () => {
    // On tape « requete » sans accent, le libellé en porte un.
    expect(filtrer('requete').map((i) => i.cle)).toContain('hub')
    expect(filtrer('TITRE').length).toBeGreaterThan(0)
  })

  it('cherche aussi dans les alias', () => {
    expect(filtrer('todo').map((i) => i.cle)).toEqual(['taches'])
  })

  it('rend une liste vide sur un filtre sans correspondance', () => {
    expect(filtrer('zzzz')).toEqual([])
  })

  it('propose les cellules exécutables avec leur meta', () => {
    const ts = INSERTIONS.find((i) => i.cle === 'ts')!
    expect(ts.bloc).toEqual({ genre: 'code', langage: 'ts', meta: 'run' })
  })
})
