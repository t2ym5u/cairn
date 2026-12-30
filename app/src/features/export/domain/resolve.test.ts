import { describe, expect, it } from 'vitest'
import type { IndexPort } from '../../../ports'
import { type PaperFence, resolveBlocks } from './resolve'

const index = {} as IndexPort

/** A feature's paper form, as the host hands it over. */
const shout: PaperFence = {
  claims: (info) => info === 'shout',
  toPaper: async (source) => {
    if (source.includes('!')) throw new Error('illisible')
    return `**${source.trim().toUpperCase()}**\n`
  },
}

const BLOC = '```shout\nbonjour\n```'

describe('resolveBlocks', () => {
  it('replaces a claimed fence by its paper form, and keeps what surrounds it', async () => {
    const out = await resolveBlocks(`avant\n\n${BLOC}\n\naprès\n`, [shout], index)
    expect(out).toBe('avant\n\n**BONJOUR**\n\n\naprès\n')
  })

  /**
   * A document that silently loses a table its author expected is worse than
   * a document where the error is visible.
   */
  it('leaves a block that fails as it stands, rather than spiriting it away', async () => {
    const casse = '```shout\nnon!\n```'
    expect(await resolveBlocks(casse, [shout], index)).toBe(casse)
  })

  it('leaves a fence nobody claims, and a note with no fence', async () => {
    const md = '# Titre\n\n```ts\nx\n```\n'
    expect(await resolveBlocks(md, [shout], index)).toBe(md)
  })

  it('handles several blocks in the same note', async () => {
    const out = await resolveBlocks(`${BLOC}\n\ntexte\n\n${BLOC}\n`, [shout], index)
    expect(out.match(/BONJOUR/g)).toHaveLength(2)
  })
})
