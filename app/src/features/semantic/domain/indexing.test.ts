import { describe, expect, it } from 'vitest'
import { toEntity } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { toEmbed, state, batches } from './indexing'

const n = (id: string, modifie: string): Entity =>
  toEntity(id, `---\ntitre: ${id}\nmodifie: ${modifie}\n---\n`, '2026-01-01')

const vault = [n('a.md', '2026-03-02'), n('b.md', '2026-03-01'), n('c.md', '2026-03-03')]

describe('toEmbed', () => {
  it('takes everything when nothing is stored', () => {
    expect(toEmbed(vault, {}, 'm')).toHaveLength(3)
  })

  it('leaves aside what is up to date', () => {
    const stored = { 'a.md': { model: 'm', maj: '2026-03-02' } }
    expect(toEmbed(vault, stored, 'm').map((e) => e.id)).toEqual(['b.md', 'c.md'])
  })

  it('takes everything again when the model has changed', () => {
    const stored = {
      'a.md': { model: 'autre', maj: '2026-12-31' },
      'b.md': { model: 'autre', maj: '2026-12-31' },
      'c.md': { model: 'autre', maj: '2026-12-31' },
    }
    expect(toEmbed(vault, stored, 'm')).toHaveLength(3)
  })

  /**
   * Oldest first: if indexing is interrupted, what is left is what was
   * changed most recently — and therefore what will be searched for.
   */
  it('works from the oldest change to the most recent', () => {
    expect(toEmbed(vault, {}, 'm').map((e) => e.id)).toEqual(['b.md', 'a.md', 'c.md'])
  })
})

describe('etat', () => {
  it('counts what is up to date and what is left', () => {
    expect(state(vault, { 'a.md': { model: 'm', maj: '2026-03-02' } }, 'm')).toEqual({
      aJour: 1,
      restant: 2,
    })
  })

  it('claims nothing about an empty vault', () => {
    expect(state([], {}, 'm')).toEqual({ aJour: 0, restant: 0 })
  })
})

describe('lots', () => {
  it('splits while preserving order, last incomplete batch included', () => {
    expect(batches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
  })

  it('returns an empty list for an empty input', () => {
    expect(batches([], 3)).toEqual([])
  })
})
