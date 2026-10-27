import { describe, expect, it } from 'vitest'
import type { Entree, Operation } from './journal'
import { isRefusal, repair } from './undo'

const e = (op: Operation): Entree[] => [{ at: '2026-10-27T10:00:00.000Z', op }]
const rien = () => false
const tout = () => true
const sauf =
  (...absents: string[]) =>
  (id: string) =>
    !absents.includes(id)

describe('nothing to undo', () => {
  it('refuse sur un journal vide', () => {
    expect(repair([], tout)).toEqual({ raison: 'rien' })
  })
})

describe('renommage', () => {
  const op: Operation = { kind: 'rename', id: 'a.md', to: 'b.md', links: ['x.md'] }

  it('puts the note back under its name, and the links with it', () => {
    expect(repair(e(op), sauf('a.md'))).toEqual({
      kind: 'renommer',
      de: 'b.md',
      vers: 'a.md',
      liens: ['x.md'],
    })
  })

  /**
   * The check worth more than the feature itself: an undo that destroys is
   * worse than no undo.
   */
  it('refuses when a note carries the old name again', () => {
    expect(repair(e(op), tout)).toEqual({ raison: 'perime', op })
  })

  it('refuses when the renamed note has since gone', () => {
    expect(repair(e(op), rien)).toEqual({ raison: 'perime', op })
  })
})

describe('suppression', () => {
  it('recreates the note from the content the log kept', () => {
    const op: Operation = { kind: 'delete', id: 'a.md', contenu: '# A\n' }
    expect(repair(e(op), rien)).toEqual({
      kind: 'recreer',
      id: 'a.md',
      contenu: '# A\n',
    })
  })

  it('refuses when the log did not keep the content', () => {
    const op: Operation = { kind: 'delete', id: 'a.md' }
    expect(repair(e(op), rien)).toEqual({ raison: 'irreversible', op })
  })

  it('refuse si une note a repris l’freeId', () => {
    const op: Operation = { kind: 'delete', id: 'a.md', contenu: '# A\n' }
    expect(repair(e(op), tout)).toEqual({ raison: 'perime', op })
  })
})

describe('tags', () => {
  it('undoes a merge: puts the old tag back, removes the new one', () => {
    const op: Operation = {
      kind: 'tag-rename',
      from: 'veille',
      to: 'veille-techno',
      notes: ['a.md', 'b.md'],
    }
    expect(repair(e(op), tout)).toEqual({
      kind: 'retablirTag',
      tag: 'veille',
      retirer: 'veille-techno',
      notes: ['a.md', 'b.md'],
    })
  })

  it('undoes a removal: puts the tag back, removing nothing', () => {
    const op: Operation = { kind: 'tag-delete', from: 'veille', notes: ['a.md'] }
    expect(repair(e(op), tout)).toEqual({
      kind: 'retablirTag',
      tag: 'veille',
      retirer: undefined,
      notes: ['a.md'],
    })
  })
})

describe('extraction', () => {
  const op: Operation = { kind: 'extract', meeting: 'r.md', created: ['a.md', 'b.md'] }

  it('deletes what it created', () => {
    expect(repair(e(op), tout)).toEqual({ kind: 'supprimer', ids: ['a.md', 'b.md'] })
  })

  /** A note already worked on again belongs to its author: hands off. */
  it('deletes only what still exists', () => {
    expect(repair(e(op), sauf('a.md'))).toEqual({ kind: 'supprimer', ids: ['b.md'] })
  })

  it('refuse quand plus rien ne subsiste', () => {
    expect(repair(e(op), rien)).toEqual({ raison: 'perime', op })
  })
})

describe('what we do not undo', () => {
  /**
   * Creating a note and opening a vault are not mistakes: deleting what
   * someone has just done would be a worse surprise than leaving it.
   */
  it('refuses a creation and a vault opening', () => {
    for (const op of [
      { kind: 'create', id: 'a.md' },
      { kind: 'vault', path: '/coffre' },
    ] as Operation[]) {
      const r = repair(e(op), tout)
      expect(isRefusal(r) && r.raison).toBe('irreversible')
    }
  })
})

describe('annuler une annulation', () => {
  /**
   * Chaining an undo onto an undo is a redo — and a button that alternates
   * between two directions is a button nobody trusts. The history stays
   * complete all the same.
   */
  it('refuse', () => {
    const op: Operation = { kind: 'undo', quoi: 'un renommage' }
    const r = repair(e(op), tout)
    expect(isRefusal(r) && r.raison).toBe('irreversible')
  })
})
