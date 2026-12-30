import { describe, expect, it } from 'vitest'
import type { Entry, Operation } from './journal'
import { isRefusal, repair } from './undo'

const e = (op: Operation): Entry[] => [{ at: '2026-10-27T10:00:00.000Z', op }]
const rien = () => false
const whole = () => true
const except =
  (...absents: string[]) =>
  (id: string) =>
    !absents.includes(id)

describe('nothing to undo', () => {
  it('refuses on an empty log', () => {
    expect(repair([], whole)).toEqual({ reason: 'nothing' })
  })
})

describe('renommage', () => {
  const op: Operation = { kind: 'rename', id: 'a.md', to: 'b.md', links: ['x.md'] }

  it('puts the note back under its name, and the links with it', () => {
    expect(repair(e(op), except('a.md'))).toEqual({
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
    expect(repair(e(op), whole)).toEqual({ reason: 'stale', op })
  })

  it('refuses when the renamed note has since gone', () => {
    expect(repair(e(op), rien)).toEqual({ reason: 'stale', op })
  })
})

describe('suppression', () => {
  it('recreates the note from the content the log kept', () => {
    const op: Operation = { kind: 'delete', id: 'a.md', content: '# A\n' }
    expect(repair(e(op), rien)).toEqual({
      kind: 'recreer',
      id: 'a.md',
      content: '# A\n',
    })
  })

  it('refuses when the log did not keep the content', () => {
    const op: Operation = { kind: 'delete', id: 'a.md' }
    expect(repair(e(op), rien)).toEqual({ reason: 'irreversible', op })
  })

  it('refuses when a note has taken the id back', () => {
    const op: Operation = { kind: 'delete', id: 'a.md', content: '# A\n' }
    expect(repair(e(op), whole)).toEqual({ reason: 'stale', op })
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
    expect(repair(e(op), whole)).toEqual({
      kind: 'retablirTag',
      tag: 'veille',
      retirer: 'veille-techno',
      notes: ['a.md', 'b.md'],
    })
  })

  it('undoes a removal: puts the tag back, removing nothing', () => {
    const op: Operation = { kind: 'tag-delete', from: 'veille', notes: ['a.md'] }
    expect(repair(e(op), whole)).toEqual({
      kind: 'retablirTag',
      tag: 'veille',
      retirer: undefined,
      notes: ['a.md'],
    })
  })
})

describe('domaines', () => {
  /**
   * A split is the dangerous one: it moves part of a domain and leaves the
   * rest. Undoing it must put back only what moved — which is why the log
   * carries the identifiers rather than a count.
   */
  it('undoes a split: puts the domain back on exactly what moved', () => {
    const op: Operation = {
      kind: 'area-set',
      from: 'ors',
      to: 'nova',
      notes: ['a.md', 'b.md'],
    }
    expect(repair(e(op), whole)).toEqual({
      kind: 'retablirDomaine',
      area: 'ors',
      notes: ['a.md', 'b.md'],
    })
  })

  it('undoes a removal the same way', () => {
    const op: Operation = { kind: 'area-set', from: 'lark', to: '', notes: ['a.md'] }
    expect(repair(e(op), whole)).toEqual({
      kind: 'retablirDomaine',
      area: 'lark',
      notes: ['a.md'],
    })
  })
})

describe('extraction', () => {
  const op: Operation = { kind: 'extract', meeting: 'r.md', created: ['a.md', 'b.md'] }

  it('deletes what it created', () => {
    expect(repair(e(op), whole)).toEqual({ kind: 'supprimer', ids: ['a.md', 'b.md'] })
  })

  /** A note already worked on again belongs to its author: hands off. */
  it('deletes only what still exists', () => {
    expect(repair(e(op), except('a.md'))).toEqual({ kind: 'supprimer', ids: ['b.md'] })
  })

  it('refuses when nothing is left', () => {
    expect(repair(e(op), rien)).toEqual({ reason: 'stale', op })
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
      const r = repair(e(op), whole)
      expect(isRefusal(r) && r.reason).toBe('irreversible')
    }
  })
})

describe('undoing an undo', () => {
  /**
   * Chaining an undo onto an undo is a redo — and a button that alternates
   * between two directions is a button nobody trusts. The history stays
   * complete all the same.
   */
  it('refuse', () => {
    const op: Operation = { kind: 'undo', quoi: 'un renommage' }
    const r = repair(e(op), whole)
    expect(isRefusal(r) && r.reason).toBe('irreversible')
  })
})

describe('a bulk gesture', () => {
  const op: Operation = {
    kind: 'bulk-set',
    field: 'project',
    to: 'projets/ors.md',
    changes: [
      { id: 'a.md', before: null, after: 'projets/ors.md' },
      { id: 'b.md', before: 'projets/old.md', after: 'projets/ors.md' },
    ],
  }

  it('puts back what each note held, on the notes still there', () => {
    expect(repair(e(op), except('a.md'))).toEqual({
      kind: 'restaurer',
      field: 'project',
      changes: [op.changes[1]],
    })
  })

  it('refuses when none of them is left', () => {
    expect(repair(e(op), rien)).toEqual({ reason: 'stale', op })
  })
})
