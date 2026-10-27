import { describe, expect, it } from 'vitest'
import { toEntity } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { resolveBlocks } from './resolve'

const n = (id: string, front: string): Entity =>
  toEntity(id, `---\n${front}\n---\n`, '2026-01-01')

const actions = [
  n('a.md', 'type: action\ntitre: Relancer\nstatut: a-faire\necheance: 2026-03-01'),
  n('b.md', 'type: action\ntitre: Relire\nstatut: en-cours'),
]

const resolveur = {
  chercher: async () => actions.map((entity) => ({ entity })),
  agreger: async () => [
    { key: 'a-faire', value: 1 },
    { key: 'en-cours', value: 1 },
  ],
}

const BLOC = ['```hub', 'titre: Actions', 'vue: table', 'types: [action]', '```'].join(
  '\n',
)

describe('resolveBlocks', () => {
  it('replaces the query with its result, as a Markdown table', async () => {
    const out = await resolveBlocks(`avant\n\n${BLOC}\n\naprès\n`, resolveur)
    expect(out).toContain('**Actions**')
    expect(out).toContain('| titre | statut | echeance |')
    expect(out).toContain('| Relancer | a-faire | 2026-03-01 |')
    // A missing value shows, rather than leaving a gaping cell.
    expect(out).toContain('| Relire | en-cours | — |')
  })

  it('keeps what surrounds the block', async () => {
    const out = await resolveBlocks(`avant\n\n${BLOC}\n\naprès\n`, resolveur)
    expect(out.startsWith('avant')).toBe(true)
    expect(out.trimEnd().endsWith('après')).toBe(true)
  })

  it('returns a list for an aggregate: two columns read better that way', async () => {
    const agrege = [
      '```hub',
      'vue: barres',
      'types: [action]',
      'grouperPar: statut',
      '```',
    ].join('\n')
    const out = await resolveBlocks(agrege, resolveur)
    expect(out).toContain('- a-faire : 1')
    expect(out).toContain('- en-cours : 1')
  })

  /**
   * A document that silently loses a table its author expected is worse than
   * a document where the error is visible.
   */
  it('leaves an unreadable block as it stands, rather than spiriting it away', async () => {
    const casse = '```hub\nvue: inexistante\n```'
    expect(await resolveBlocks(casse, resolveur)).toBe(casse)
  })

  it('does not touch a note with no block', async () => {
    const md = '# Titre\n\ndu texte\n'
    expect(await resolveBlocks(md, resolveur)).toBe(md)
  })

  it('handles several blocks in the same note', async () => {
    const out = await resolveBlocks(`${BLOC}\n\ntexte\n\n${BLOC}\n`, resolveur)
    expect(out.match(/\*\*Actions\*\*/g)).toHaveLength(2)
  })

  it('escapes a pipe, which would break the table', async () => {
    const avecBarre = {
      ...resolveur,
      chercher: async () => [{ entity: n('x.md', 'type: action\ntitre: "a | b"') }],
    }
    expect(await resolveBlocks(BLOC, avecBarre)).toContain('a \\| b')
  })
})
