import { describe, expect, it } from 'vitest'
import {
  parse,
  folderOf,
  describeOperation,
  prune,
  serialise,
  touchesSeveralNotes,
  type Entry,
} from './journal'

describe('describe', () => {
  it('names the note, not its path', () => {
    expect(describeOperation({ kind: 'delete', id: 'projets/refonte.md' })).toBe(
      'Note « refonte » supprimée',
    )
  })

  it('says how many notes an operation rewrote, and stays quiet when none', () => {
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

  it('agrees the singular', () => {
    expect(
      describeOperation({ kind: 'tag-delete', from: 'veille', notes: ['n0.md'] }),
    ).toBe('Tag #veille retiré de 1 note')
  })
})

describe('un domaine déplacé', () => {
  it('says where it went, and that it went nowhere', () => {
    expect(
      describeOperation({
        kind: 'area-set',
        from: 'ors',
        to: 'nova',
        notes: ['a.md', 'b.md'],
      }),
    ).toBe('Domaine « ors » devenu « nova » dans 2 notes')
    expect(
      describeOperation({ kind: 'area-set', from: 'lark', to: '', notes: ['a.md'] }),
    ).toBe('Domaine « lark » retiré de 1 note')
  })

  it('names the subject or the date a bulk gesture set', () => {
    const changes = [
      { id: 'a.md', before: null, after: 'x' },
      { id: 'b.md', before: null, after: 'x' },
    ]
    expect(
      describeOperation({
        kind: 'bulk-set',
        field: 'project',
        to: 'projets/ors.md',
        changes,
      }),
    ).toBe('Sujet « ors » posé sur 2 notes')
    expect(
      describeOperation({ kind: 'bulk-set', field: 'due', to: '2026-11-15', changes }),
    ).toBe('Échéance 2026-11-15 posée sur 2 notes')
    expect(
      describeOperation({ kind: 'bulk-set', field: 'project', to: '', changes }),
    ).toBe('Sujet retiré de 2 notes')
  })
})

describe('touchesSeveralNotes', () => {
  it('tells what overflowed its target — which is what one looks for in a log', () => {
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

describe('parse', () => {
  const e: Entry = { at: '2026-10-21T10:00:00.000Z', op: { kind: 'delete', id: 'a.md' } }

  it('round-trips', () => {
    expect(parse(serialise(e))).toEqual([e])
  })

  it('survives a last line truncated by an abrupt stop', () => {
    expect(parse(`${serialise(e)}{"at":"2026-`)).toEqual([e])
  })

  it('drops what is not the expected shape', () => {
    expect(parse('{"bidon":1}\n[]\n"texte"')).toEqual([])
  })
})

describe('prune', () => {
  it('keeps the most recent ones', () => {
    const beaucoup = Array.from({ length: 10 }, (_, i) => ({
      at: String(i),
      op: { kind: 'delete', id: `${i}.md` } as const,
    }))
    expect(prune(beaucoup, 3).map((x) => x.at)).toEqual(['7', '8', '9'])
    expect(prune(beaucoup, 20)).toHaveLength(10)
  })
})

describe('folderOf', () => {
  it('tells a rename from a move', () => {
    expect(folderOf('projets/a.md')).toBe('projets')
    expect(folderOf('a.md')).toBe('')
    expect(folderOf('a/b/c.md')).toBe('a/b')
  })
})
