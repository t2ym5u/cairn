import { describe, expect, it } from 'vitest'
import { remplacerLiens, viseEntite } from './rename'

describe('viseEntite', () => {
  it('reconnaît un lien avec ou sans extension', () => {
    expect(viseEntite('notes/a', 'notes/a.md')).toBe(true)
    expect(viseEntite('notes/a.md', 'notes/a.md')).toBe(true)
  })

  it('ne confond pas deux chemins voisins', () => {
    expect(viseEntite('notes/ab', 'notes/a.md')).toBe(false)
  })
})

describe('remplacerLiens', () => {
  const ancien = 'notes/ancien.md'
  const nouveau = 'archive/nouveau.md'

  it("réécrit un lien simple sans ajouter d'extension", () => {
    expect(remplacerLiens('Voir [[notes/ancien]].', ancien, nouveau)).toBe(
      'Voir [[archive/nouveau]].',
    )
  })

  it("conserve l'extension si le lien la portait", () => {
    expect(remplacerLiens('[[notes/ancien.md]]', ancien, nouveau)).toBe(
      '[[archive/nouveau.md]]',
    )
  })

  it("préserve l'alias, qui appartient à l'auteur du lien", () => {
    expect(remplacerLiens('[[notes/ancien|mon texte]]', ancien, nouveau)).toBe(
      '[[archive/nouveau|mon texte]]',
    )
  })

  it("préserve l'ancre", () => {
    expect(remplacerLiens('[[notes/ancien#section]]', ancien, nouveau)).toBe(
      '[[archive/nouveau#section]]',
    )
  })

  it('préserve ancre et alias ensemble', () => {
    expect(remplacerLiens('[[notes/ancien#s|texte]]', ancien, nouveau)).toBe(
      '[[archive/nouveau#s|texte]]',
    )
  })

  it("laisse intacts les liens vers d'autres notes", () => {
    const c = '[[notes/autre]] et [[notes/ancien]]'
    expect(remplacerLiens(c, ancien, nouveau)).toBe(
      '[[notes/autre]] et [[archive/nouveau]]',
    )
  })

  it('réécrit toutes les occurrences', () => {
    const c = '[[notes/ancien]] puis [[notes/ancien|bis]]'
    expect(remplacerLiens(c, ancien, nouveau)).toBe(
      '[[archive/nouveau]] puis [[archive/nouveau|bis]]',
    )
  })
})
