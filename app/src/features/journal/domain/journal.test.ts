import { describe, expect, it } from 'vitest'
import {
  analyser,
  dossierDe,
  decrire,
  elaguer,
  serialiser,
  touchePlusieursNotes,
  type Entree,
} from './journal'

describe('decrire', () => {
  it('nomme la note, pas son chemin', () => {
    expect(decrire({ kind: 'delete', id: 'projets/refonte.md' })).toBe(
      'Note « refonte » supprimée',
    )
  })

  it("dit combien de notes une opération a réécrites, et se tait s'il n'y en a pas", () => {
    expect(
      decrire({
        kind: 'rename',
        id: 'a.md',
        to: 'b.md',
        links: [
          'n0.md',
          'n1.md',
          'n2.md',
          'n3.md',
          'n4.md',
          'n5.md',
          'n6.md',
          'n7.md',
          'n8.md',
          'n9.md',
          'n10.md',
          'n11.md',
        ],
      }),
    ).toBe('Note « a » renommée en « b », 12 notes réécrites')
    expect(decrire({ kind: 'rename', id: 'a.md', to: 'b.md', links: [] })).toBe(
      'Note « a » renommée en « b »',
    )
  })

  it('accorde le singulier', () => {
    expect(decrire({ kind: 'tag-delete', from: 'veille', notes: ['n0.md'] })).toBe(
      'Tag #veille retiré de 1 note',
    )
  })
})

describe('touchePlusieursNotes', () => {
  it("distingue ce qui déborde de sa cible — c'est ce qu'on cherche dans un journal", () => {
    expect(touchePlusieursNotes({ kind: 'delete', id: 'a.md' })).toBe(false)
    expect(
      touchePlusieursNotes({ kind: 'rename', id: 'a.md', to: 'b.md', links: [] }),
    ).toBe(false)
    expect(
      touchePlusieursNotes({
        kind: 'rename',
        id: 'a.md',
        to: 'b.md',
        links: ['n0.md', 'n1.md', 'n2.md'],
      }),
    ).toBe(true)
    expect(
      touchePlusieursNotes({
        kind: 'extract',
        meeting: 'r.md',
        created: ['n0.md', 'n1.md', 'n2.md', 'n3.md'],
      }),
    ).toBe(true)
  })
})

describe('analyser', () => {
  const e: Entree = { at: '2026-10-21T10:00:00.000Z', op: { kind: 'delete', id: 'a.md' } }

  it('fait un aller-retour', () => {
    expect(analyser(serialiser(e))).toEqual([e])
  })

  it('survit à une dernière ligne tronquée par un arrêt brutal', () => {
    expect(analyser(`${serialiser(e)}{"at":"2026-`)).toEqual([e])
  })

  it('écarte ce qui n’a pas la forme attendue', () => {
    expect(analyser('{"bidon":1}\n[]\n"texte"')).toEqual([])
  })
})

describe('elaguer', () => {
  it('garde les plus récentes', () => {
    const beaucoup = Array.from({ length: 10 }, (_, i) => ({
      at: String(i),
      op: { kind: 'delete', id: `${i}.md` } as const,
    }))
    expect(elaguer(beaucoup, 3).map((x) => x.at)).toEqual(['7', '8', '9'])
    expect(elaguer(beaucoup, 20)).toHaveLength(10)
  })
})

describe('dossierDe', () => {
  it('sépare un renommage d’un déplacement', () => {
    expect(dossierDe('projets/a.md')).toBe('projets')
    expect(dossierDe('a.md')).toBe('')
    expect(dossierDe('a/b/c.md')).toBe('a/b')
  })
})
