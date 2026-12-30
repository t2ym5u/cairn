/**
 * The in-memory answer to a criterion follows the SQL one rule for rule
 * (`app/src/adapters/tauri/sql.ts`): these cases are the ones a difference
 * would show up in first.
 */
import { describe, expect, it } from 'vitest'
import { type Entity, newEntity } from '../src/core'
import { aggregate, parseText, search, textScore } from '../src/query'

const make = (
  type: Parameters<typeof newEntity>[0],
  title: string,
  extra: Record<string, unknown> = {},
) => ({ ...newEntity(type, title, []), ...extra }) as Entity

const vault: Entity[] = [
  make('projet', 'Refonte', {
    id: 'projets/refonte.md',
    status: 'actif',
    modified: '2026-10-01',
  }),
  make('action', 'Écrire le devis', {
    project: 'projets/refonte.md',
    status: 'a-faire',
    due: '2026-11-10',
    modified: '2026-10-20',
  }),
  make('action', 'Relancer Léa', {
    status: 'en-attente',
    modified: '2026-10-25',
    tags: ['client'],
  }),
  make('action', 'Archiver', {
    status: 'fait',
    due: '2026-09-01',
    modified: '2026-09-02',
  }),
  make('reunion', 'Cadrage', { projects: ['projets/refonte.md'], date: '2026-10-21' }),
  make('note', 'Modèle', { id: '_modeles/modele.md' }),
  make('note', 'Idée en vrac', {
    content: 'Un devis pour plus tard',
    modified: '2026-10-30',
  }),
]
const titles = (es: Entity[]) => es.map((e) => e.title)

describe('filters', () => {
  it('combines type, status and subject with AND', () => {
    expect(
      titles(
        search(vault, {
          types: ['action'],
          statuts: ['a-faire'],
          project: 'projets/refonte.md',
        }),
      ),
    ).toEqual(['Écrire le devis'])
  })

  it('sans: projet skips templates and attached meetings', () => {
    expect(titles(search(vault, { sans: ['projet'] })).sort()).toEqual(
      ['Archiver', 'Idée en vrac', 'Relancer Léa'].sort(),
    )
  })

  it('bounds compare dates as text and drop empty fields', () => {
    expect(
      titles(search(vault, { depuis: { field: 'echeance', value: '2026-10-01' } })),
    ).toEqual(['Écrire le devis'])
  })

  it('orders by most recently modified by default, or as asked', () => {
    expect(titles(search(vault, { types: ['action'] }))).toEqual([
      'Relancer Léa',
      'Écrire le devis',
      'Archiver',
    ])
    expect(
      titles(
        search(vault, { types: ['action'], sort: [{ field: 'echeance', sens: 'asc' }] }),
      ),
    ).toEqual([
      'Relancer Léa', // no due date: NULL first, as SQLite does
      'Archiver',
      'Écrire le devis',
    ])
  })

  it('caps the results', () => {
    expect(search(vault, { limite: 2 })).toHaveLength(2)
  })
})

describe('text', () => {
  it('ignores accents and case, matches by prefix', () => {
    expect(titles(search(vault, { text: 'ecri' }))).toEqual(['Écrire le devis'])
    expect(titles(search(vault, { text: 'LEA' }))).toEqual(['Relancer Léa'])
  })

  it('requires every word, ranks the title first', () => {
    expect(titles(search(vault, { text: 'devis' }))).toEqual([
      'Écrire le devis',
      'Idée en vrac',
    ])
    expect(titles(search(vault, { text: 'devis tard' }))).toEqual(['Idée en vrac'])
  })

  it('reads phrases and exclusions', () => {
    expect(titles(search(vault, { text: '"pour plus"' }))).toEqual(['Idée en vrac'])
    expect(titles(search(vault, { text: 'devis -tard' }))).toEqual(['Écrire le devis'])
  })

  it('matches nothing on a purely negative query, as FTS5', () => {
    expect(textScore(vault[0], parseText('-devis'))).toBeNull()
  })

  it('searches tags', () => {
    expect(titles(search(vault, { text: 'client' }))).toEqual(['Relancer Léa'])
  })
})

describe('aggregate', () => {
  it('counts by status, largest first', () => {
    const groups = aggregate(vault, { types: ['action'], grouperPar: 'statut' })
    expect(groups).toHaveLength(3)
    expect(groups.every((g) => g.value === 1)).toBe(true)
  })

  it('keeps an empty key as null', () => {
    const groups = aggregate(vault, { types: ['action'], grouperPar: 'echeance' })
    expect(groups.map((g) => g.key)).toContain(null)
  })

  it('refuses a sum with nothing to sum', () => {
    expect(() => aggregate(vault, { grouperPar: 'type', agregat: 'somme' })).toThrow()
  })
})
