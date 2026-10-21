import { describe, expect, it } from 'vitest'
import {
  champsEditables,
  inventaireDomaines,
  inventaireTags,
  normaliserTag,
  renommerTag,
} from './fields'

describe('champsEditables', () => {
  it('expose les champs propres au type puis les communs', () => {
    const keys = champsEditables('action').map((c) => c.key)
    expect(keys.slice(0, 2)).toEqual(['statut', 'projet'])
    expect(keys).toContain('tags')
  })

  it('rend « modifie » non modifiable : il est posé à l\'écriture', () => {
    const modified = champsEditables('note').find((c) => c.key === 'modifie')
    expect(modified?.controle).toBe('lecture')
  })
})

describe('inventaireTags', () => {
  it('compte chaque note une seule fois par tag', () => {
    const e = [{ tags: ['perso', 'perso', 'outil'] }, { tags: ['outil'] }]
    expect(inventaireTags(e)).toEqual([
      { tag: 'outil', nombre: 2 },
      { tag: 'perso', nombre: 1 },
    ])
  })
})

describe('normaliserTag', () => {
  it('uniformise la casse, les espaces et le croisillon', () => {
    expect(normaliserTag('  #Mon Tag ')).toBe('mon-tag')
  })

  it('conserve les accents', () => {
    expect(normaliserTag('Réunion')).toBe('réunion')
  })
})

describe('renommerTag', () => {
  it('renomme', () => {
    expect(renommerTag(['a', 'b'], 'a', 'c')).toEqual(['c', 'b'])
  })

  it('fusionne sans créer de doublon', () => {
    // C'est tout l'intérêt d'unifier : « projets » et « projet » deviennent un seul tag.
    expect(renommerTag(['projet', 'projets'], 'projets', 'projet')).toEqual(['projet'])
  })

  it('supprime quand la cible est vide', () => {
    expect(renommerTag(['a', 'b'], 'a', '  ')).toEqual(['b'])
  })

  it('laisse intacte une liste sans le tag visé', () => {
    expect(renommerTag(['x'], 'a', 'b')).toEqual(['x'])
  })
})

describe('inventaireDomaines', () => {
  it('compte et classe par fréquence', () => {
    const e = [
      { area: 'interne' }, { area: 'dev' }, { area: 'interne' },
      { area: '  ' }, {},
    ]
    expect(inventaireDomaines(e)).toEqual([
      { area: 'interne', nombre: 2 },
      { area: 'dev', nombre: 1 },
    ])
  })

  it('ignore les domaines vides ou absents', () => {
    expect(inventaireDomaines([{}, { area: '' }])).toEqual([])
  })
})
