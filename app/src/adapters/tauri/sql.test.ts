import { describe, expect, it } from 'vitest'
import { aggregateQuery, searchQuery, toFts } from './sql'

describe('searchQuery', () => {
  it('joins FTS5 only when text is asked for', () => {
    expect(searchQuery({ types: ['action'] }).sql).not.toContain('entites_fts')
    expect(searchQuery({ text: 'abc' }).sql).toContain('entites_fts MATCH')
  })

  it('binds every value of the criterion as a parameter', () => {
    const { sql, params } = searchQuery({
      types: ['action', 'note'],
      project: 'projets/p.md',
      statuts: ['a-faire'],
      limite: 10,
    })
    // No value from the criteria may appear literally in the SQL.
    for (const v of ['action', 'note', 'projets/p.md', 'a-faire']) {
      expect(sql).not.toContain(v)
    }
    expect(params).toEqual(['action', 'note', 'projets/p.md', 'a-faire', 10])
  })

  it('plafonne la limite', () => {
    expect(searchQuery({ limite: 999_999 }).params.at(-1)).toBe(1000)
  })

  it('negates bm25 to honour the « higher is better » convention', () => {
    expect(searchQuery({ text: 'abc' }).sql).toContain('-bm25(entites_fts)')
  })

  it('rejects a sort field outside the closed list', () => {
    expect(() =>
      searchQuery({
        sort: [{ field: 'contenu; DROP TABLE entites' as never, sens: 'asc' }],
      }),
    ).toThrow(/erreur\.unknownField/)
  })

  it('rejects a bound field outside the closed list', () => {
    expect(() =>
      searchQuery({ depuis: { field: 'e.id) --' as never, value: 'x' } }),
    ).toThrow(/erreur\.unknownField/)
  })
})

describe('aggregateQuery', () => {
  it('groups and counts by default', () => {
    const { sql } = aggregateQuery({ grouperPar: 'statut' })
    expect(sql).toContain('GROUP BY e.statut')
    expect(sql).toContain('COUNT(*)')
  })

  it('requires a « sur » field for every aggregate but compte', () => {
    expect(() => aggregateQuery({ grouperPar: 'projet', agregat: 'somme' })).toThrow(
      /erreur\.agregatSansSur/,
    )
  })

  it('rejects a grouping field outside the closed list', () => {
    expect(() => aggregateQuery({ grouperPar: 'donnees' as never })).toThrow(
      /erreur\.unknownField/,
    )
  })
})

describe('grammaire de recherche', () => {
  it('combines the terms with AND, and a prefix', () => {
    expect(toFts('reunion cadrage')).toBe('"reunion"* AND "cadrage"*')
  })

  it('traite une expression entre guillemets comme une phrase exacte', () => {
    // No `*` on a phrase: the user is asking for that exact run of words.
    expect(toFts('"compte rendu"')).toBe('"compte rendu"')
    expect(toFts('projet "compte rendu"')).toBe('"projet"* AND "compte rendu"')
  })

  it("subtracts terms prefixed with a dash", () => {
    expect(toFts('projet -archive')).toBe('"projet"* NOT ("archive")')
  })

  it('retranche aussi une phrase exclue', () => {
    expect(toFts('a -"vieux dossier"')).toBe('"a"* NOT ("vieux dossier")')
  })

  it("returns an empty query when there are only exclusions", () => {
    // FTS5 rejects a purely negative query, and there would be nothing to
    // subtract from anyway.
    expect(toFts('-archive')).toBe('')
  })

  it("neutralises FTS5 operators typed by the user", () => {
    expect(toFts('a OR b')).toBe('"a"* AND "OR"* AND "b"*')
    expect(toFts('x* NEAR y')).toBe('"x*"* AND "NEAR"* AND "y"*')
  })
})
