import { describe, expect, it } from 'vitest'
import { replaceLinks, targetsEntity } from './rename'

describe('targetsEntity', () => {
  it('recognises a link with or without its extension', () => {
    expect(targetsEntity('notes/a', 'notes/a.md')).toBe(true)
    expect(targetsEntity('notes/a.md', 'notes/a.md')).toBe(true)
  })

  it('ne confond pas deux chemins voisins', () => {
    expect(targetsEntity('notes/ab', 'notes/a.md')).toBe(false)
  })
})

describe('replaceLinks', () => {
  const ancien = 'notes/ancien.md'
  const nouveau = 'archive/nouveau.md'

  it("rewrites a plain link without adding an extension", () => {
    expect(replaceLinks('Voir [[notes/ancien]].', ancien, nouveau)).toBe(
      'Voir [[archive/nouveau]].',
    )
  })

  it("keeps the extension when the link carried one", () => {
    expect(replaceLinks('[[notes/ancien.md]]', ancien, nouveau)).toBe(
      '[[archive/nouveau.md]]',
    )
  })

  it("keeps the alias, which belongs to whoever wrote the link", () => {
    expect(replaceLinks('[[notes/ancien|mon texte]]', ancien, nouveau)).toBe(
      '[[archive/nouveau|mon texte]]',
    )
  })

  it("keeps the anchor", () => {
    expect(replaceLinks('[[notes/ancien#section]]', ancien, nouveau)).toBe(
      '[[archive/nouveau#section]]',
    )
  })

  it('keeps anchor and alias together', () => {
    expect(replaceLinks('[[notes/ancien#s|texte]]', ancien, nouveau)).toBe(
      '[[archive/nouveau#s|texte]]',
    )
  })

  it("laisse intacts les liens vers d'autres notes", () => {
    const c = '[[notes/autre]] et [[notes/ancien]]'
    expect(replaceLinks(c, ancien, nouveau)).toBe(
      '[[notes/autre]] et [[archive/nouveau]]',
    )
  })

  it('rewrites every occurrence', () => {
    const c = '[[notes/ancien]] puis [[notes/ancien|bis]]'
    expect(replaceLinks(c, ancien, nouveau)).toBe(
      '[[archive/nouveau]] puis [[archive/nouveau|bis]]',
    )
  })
})
