import { describe, expect, it } from 'vitest'
import { versEntite } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { aEmbarquer, etat, lots } from './indexing'

const n = (id: string, modifie: string): Entity =>
  versEntite(id, `---\ntitre: ${id}\nmodifie: ${modifie}\n---\n`, '2026-01-01')

const coffre = [n('a.md', '2026-03-02'), n('b.md', '2026-03-01'), n('c.md', '2026-03-03')]

describe('aEmbarquer', () => {
  it('prend tout quand rien n’est stocké', () => {
    expect(aEmbarquer(coffre, {}, 'm')).toHaveLength(3)
  })

  it('laisse de côté ce qui est à jour', () => {
    const stocke = { 'a.md': { modele: 'm', maj: '2026-03-02' } }
    expect(aEmbarquer(coffre, stocke, 'm').map((e) => e.id)).toEqual(['b.md', 'c.md'])
  })

  it('reprend tout quand le modèle a changé', () => {
    const stocke = {
      'a.md': { modele: 'autre', maj: '2026-12-31' },
      'b.md': { modele: 'autre', maj: '2026-12-31' },
      'c.md': { modele: 'autre', maj: '2026-12-31' },
    }
    expect(aEmbarquer(coffre, stocke, 'm')).toHaveLength(3)
  })

  /**
   * La plus ancienne d'abord : si l'indexation est interrompue, ce qui reste
   * est ce qu'on a modifié le plus récemment — donc ce qu'on cherchera.
   */
  it('traite de la plus ancienne modification à la plus récente', () => {
    expect(aEmbarquer(coffre, {}, 'm').map((e) => e.id)).toEqual(['b.md', 'a.md', 'c.md'])
  })
})

describe('etat', () => {
  it('compte ce qui est à jour et ce qui reste', () => {
    expect(etat(coffre, { 'a.md': { modele: 'm', maj: '2026-03-02' } }, 'm')).toEqual({
      aJour: 1,
      restant: 2,
    })
  })

  it('sur un coffre vide, ne prétend rien', () => {
    expect(etat([], {}, 'm')).toEqual({ aJour: 0, restant: 0 })
  })
})

describe('lots', () => {
  it('découpe en préservant l’ordre, dernier lot incomplet compris', () => {
    expect(lots([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
  })

  it('rend une liste vide pour une entrée vide', () => {
    expect(lots([], 3)).toEqual([])
  })
})
