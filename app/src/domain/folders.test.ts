import { describe, expect, it } from 'vitest'
import { ancestorsOf, folderRows } from './folders'
import type { Entity } from './types'

const note = (id: string): Entity =>
  ({
    id,
    type: 'note',
    title: id.split('/').pop(),
    created: '2026-01-01',
    modified: '2026-01-01',
    content: '',
    links: [],
    tags: [],
  }) as Entity

const VAULT = [
  note('documentation/ors/api.md'),
  note('documentation/ors/batch.md'),
  note('documentation/crm/flux.md'),
  note('projets/refonte.md'),
  note('a-trier.md'),
]

const drawn = (folded: string[] = []) =>
  folderRows(VAULT, new Set(folded)).map((r) => `${'  '.repeat(r.depth)}${r.name}`)

describe('folderRows', () => {
  it('nests, where the flat grouping listed siblings', () => {
    expect(drawn()).toEqual(['/', 'documentation', '  crm', '  ors', 'projets'])
  })

  it('puts the loose notes first, under « / », and only when there are any', () => {
    expect(folderRows(VAULT, new Set())[0]).toMatchObject({ path: '/', total: 1 })
    expect(folderRows([note('x/y.md')], new Set()).map((r) => r.path)).toEqual(['x'])
  })

  it('counts a folder’s notes and everything below it', () => {
    const rows = folderRows(VAULT, new Set())
    expect(rows.find((r) => r.path === 'documentation')).toMatchObject({
      total: 3,
      entities: [],
    })
    expect(rows.find((r) => r.path === 'documentation/ors')?.entities).toHaveLength(2)
  })

  it('keeps a folded folder’s own row, and walks nothing under it', () => {
    // One has to be able to unfold it again.
    expect(drawn(['documentation'])).toEqual(['/', 'documentation', 'projets'])
  })

  it('gives a folder with no notes of its own a row all the same', () => {
    // `documentation` holds nothing directly; without its row there would be
    // nothing to fold.
    expect(drawn()).toContain('documentation')
  })

  it('orders folders by name, accents and all', () => {
    const v = [note('zèbre/a.md'), note('alpha/a.md'), note('Évidence/a.md')]
    expect(folderRows(v, new Set()).map((r) => r.name)).toEqual([
      'alpha',
      'Évidence',
      'zèbre',
    ])
  })

  it('returns nothing for an empty vault', () => {
    expect(folderRows([], new Set())).toEqual([])
  })
})

describe('ancestorsOf', () => {
  it('names every folder on the way, outermost first', () => {
    expect(ancestorsOf('documentation/ors/api.md')).toEqual([
      'documentation',
      'documentation/ors',
    ])
  })

  it('answers « / » for a note at the root', () => {
    expect(ancestorsOf('a-trier.md')).toEqual(['/'])
  })
})
