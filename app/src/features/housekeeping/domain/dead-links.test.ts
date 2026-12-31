import { describe, expect, it } from 'vitest'
import type { Entity } from '../../api'
import { deadLinkReport } from './dead-links'

const note = (id: string, content: string, title = id): Entity =>
  ({
    id,
    type: 'note',
    title,
    content,
    created: '2026-12-01',
    modified: '2026-12-01',
  }) as Entity

describe('deadLinkReport', () => {
  it('finds a link to a note that does not exist', () => {
    const r = deadLinkReport([note('notes/a.md', 'Voir [[notes/disparue]].')])
    expect(r.total).toBe(1)
    expect(r.targets).toEqual([
      { target: 'notes/disparue', sources: [{ id: 'notes/a.md', title: 'notes/a.md' }] },
    ])
  })

  it('accepts a note named by its path or its file name, as Obsidian does', () => {
    const r = deadLinkReport([
      note('projets/refonte.md', ''),
      note('notes/a.md', '[[projets/refonte]] [[refonte]] [[projets/refonte.md]]'),
    ])
    expect(r.total).toBe(0)
  })

  it('gathers by target, most cited first', () => {
    const r = deadLinkReport([
      note('notes/a.md', '[[vieux]] [[autre]]'),
      note('notes/b.md', '[[vieux]]'),
      note('notes/c.md', '[[vieux]] [[vieux]]'),
    ])
    expect(r.targets.map((t) => [t.target, t.sources.length])).toEqual([
      ['vieux', 3],
      ['autre', 1],
    ])
    expect(r.total).toBe(4)
  })

  it('ignores links inside code, attachments and templates', () => {
    const r = deadLinkReport([
      note('notes/a.md', '```\n[[dans-le-code]]\n```\n`[[en-ligne]]` ![[schema.png]]'),
      note('_modeles/reunion.md', '[[à-remplir]]'),
    ])
    expect(r.total).toBe(0)
  })
})
