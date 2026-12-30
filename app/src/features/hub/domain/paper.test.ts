import { describe, expect, it } from 'vitest'
import { toEntity } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { toPaper } from './paper'

const n = (id: string, front: string): Entity =>
  toEntity(id, `---\n${front}\n---\n`, '2026-01-01')

const actions = [
  n('a.md', 'type: action\ntitre: Relancer\nstatut: a-faire\necheance: 2026-03-01'),
  n('b.md', 'type: action\ntitre: Relire\nstatut: en-cours'),
]

const index = {
  chercher: async () => actions.map((entity) => ({ entity, score: 0 })),
  agreger: async () => [
    { key: 'a-faire', value: 1 },
    { key: 'en-cours', value: 1 },
  ],
}

const BLOC = ['titre: Actions', 'vue: table', 'types: [action]'].join('\n')

describe('a hub block on paper', () => {
  it('is its result, as a Markdown table', async () => {
    const out = await toPaper(BLOC, index)
    expect(out).toContain('**Actions**')
    expect(out).toContain('| titre | statut | echeance |')
    expect(out).toContain('| Relancer | a-faire | 2026-03-01 |')
    // A missing value shows, rather than leaving a gaping cell.
    expect(out).toContain('| Relire | en-cours | — |')
  })

  it('is a list for an aggregate: two columns read better that way', async () => {
    const out = await toPaper('vue: barres\ntypes: [action]\ngrouperPar: statut', index)
    expect(out).toContain('- a-faire : 1')
    expect(out).toContain('- en-cours : 1')
  })

  it('refuses a block that does not parse, so the export keeps it visible', async () => {
    await expect(toPaper('vue: inexistante', index)).rejects.toThrow()
  })

  it('escapes a pipe, which would break the table', async () => {
    const withBar = {
      ...index,
      chercher: async () => [
        { entity: n('x.md', 'type: action\ntitre: "a | b"'), score: 0 },
      ],
    }
    expect(await toPaper(BLOC, withBar)).toContain('a \\| b')
  })
})
