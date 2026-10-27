import { describe, expect, it } from 'vitest'
import {
  analyser,
  folderOf,
  describeOperation,
  prune,
  serialise,
  touchesSeveralNotes,
  type Entree,
} from './journal'

describe('describe', () => {
  it('nomme la note, pas son chemin', () => {
    expect(describeOperation({ kind: 'delete', id: 'projets/refonte.md' })).toBe(
      'Note « refonte » supprimée',
    )
  })

  it("dit combien de notes une opération a réécrites, et se tait s'il n'y en a pas", () => {
    expect(
      describeOperation({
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
    expect(describeOperation({ kind: 'rename', id: 'a.md', to: 'b.md', links: [] })).toBe(
      'Note « a » renommée en « b »',
    )
  })

  it('accorde le singulier', () => {
    expect(
      describeOperation({ kind: 'tag-delete', from: 'veille', notes: ['n0.md'] }),
    ).toBe('Tag #veille retiré de 1 note')
  })
})

describe('touchesSeveralNotes', () => {
  it("distingue ce qui déborde de sa cible — c'est ce qu'on cherche dans un journal", () => {
    expect(touchesSeveralNotes({ kind: 'delete', id: 'a.md' })).toBe(false)
    expect(
      touchesSeveralNotes({ kind: 'rename', id: 'a.md', to: 'b.md', links: [] }),
    ).toBe(false)
    expect(
      touchesSeveralNotes({
        kind: 'rename',
        id: 'a.md',
        to: 'b.md',
        links: ['n0.md', 'n1.md', 'n2.md'],
      }),
    ).toBe(true)
    expect(
      touchesSeveralNotes({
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
    expect(analyser(serialise(e))).toEqual([e])
  })

  it('survit à une dernière ligne tronquée par un arrêt brutal', () => {
    expect(analyser(`${serialise(e)}{"at":"2026-`)).toEqual([e])
  })

  it('écarte ce qui n’a pas la forme attendue', () => {
    expect(analyser('{"bidon":1}\n[]\n"texte"')).toEqual([])
  })
})

describe('prune', () => {
  it('garde les plus récentes', () => {
    const beaucoup = Array.from({ length: 10 }, (_, i) => ({
      at: String(i),
      op: { kind: 'delete', id: `${i}.md` } as const,
    }))
    expect(prune(beaucoup, 3).map((x) => x.at)).toEqual(['7', '8', '9'])
    expect(prune(beaucoup, 20)).toHaveLength(10)
  })
})

describe('folderOf', () => {
  it('sépare un renommage d’un déplacement', () => {
    expect(folderOf('projets/a.md')).toBe('projets')
    expect(folderOf('a.md')).toBe('')
    expect(folderOf('a/b/c.md')).toBe('a/b')
  })
})
