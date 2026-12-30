import { describe, expect, it } from 'vitest'
import { folderOf, rank, rankCommands } from './palette'
import type { Entity } from './types'

const note = (id: string, title: string, modified = '2026-01-01'): Entity =>
  ({
    id,
    type: 'note',
    title,
    created: '2026-01-01',
    modified,
    content: '',
    links: [],
    tags: [],
  }) as Entity

const VAULT = [
  note('notes/exemple-de-blocs.md', 'Exemple de blocs', '2026-10-01'),
  note('documentation/ors/api-commandes.md', 'API Commandes', '2026-10-20'),
  note('projets/refonte-ors.md', 'Refonte ORS', '2026-10-28'),
  note('reunions/point-hebdo.md', 'Point hebdo', '2026-09-01'),
]

const titles = (q: string, v = VAULT) => rank(v, q).map((h) => h.entity.title)

describe('rank', () => {
  it('answers an empty query with what was touched most recently', () => {
    // Opening the palette and pressing Enter lands on what one was just doing.
    expect(titles('')).toEqual([
      'Refonte ORS',
      'API Commandes',
      'Exemple de blocs',
      'Point hebdo',
    ])
  })

  it('matches a subsequence, not a substring', () => {
    // The whole point: one does not have to finish one's words.
    expect(titles('exdb')).toEqual(['Exemple de blocs'])
  })

  it('ignores case and accents', () => {
    expect(titles('REFONTE')).toEqual(['Refonte ORS'])
    expect(titles('reunion', [note('a.md', 'Réunion de cadrage')])).toHaveLength(1)
  })

  it('treats a typed space as nothing at all', () => {
    expect(titles('api com')).toEqual(titles('apicom'))
  })

  it('puts a title match ahead of a path match, whatever they score', () => {
    // One types the name of a note, and only falls back on where it is filed.
    const r = rank(VAULT, 'ors')
    expect(r[0].entity.title).toBe('Refonte ORS')
    expect(r[0].on).toBe('title')
    expect(r.map((h) => h.on)).toContain('path')
  })

  it('finds a note by its folder when the title says nothing', () => {
    const r = rank(VAULT, 'documentation')
    expect(r.map((h) => h.entity.title)).toEqual(['API Commandes'])
    expect(r[0].on).toBe('path')
  })

  it('prefers letters that start a word', () => {
    const v = [note('a.md', 'Compte rendu atelier'), note('b.md', 'Carte des contrats')]
    expect(titles('cra', v)[0]).toBe('Compte rendu atelier')
  })

  it('prefers the tighter match when both are matches', () => {
    const v = [note('a.md', 'Organisation régulière des sujets'), note('b.md', 'ORS')]
    expect(titles('ors', v)[0]).toBe('ORS')
  })

  /**
   * The case that forced scoring both greedy walks.
   *
   * Leftmost takes the `o` of « Refonte » and scatters; the three letters of
   * « ORS », consecutive and starting a word, are what the rightmost walk
   * finds — and what anyone typing `ors` meant.
   */
  it('finds the word, not the first letters that happen to line up', () => {
    const [hit] = rank([note('a.md', 'Refonte ORS')], 'ors')
    expect(hit.chunks).toEqual([
      { text: 'Refonte ', trouve: false },
      { text: 'ORS', trouve: true },
    ])
  })

  it('returns nothing when a letter is missing', () => {
    expect(titles('zzz')).toEqual([])
  })

  it('honours the limit', () => {
    const many = Array.from({ length: 60 }, (_, i) => note(`n${i}.md`, `Note ${i}`))
    expect(rank(many, 'note')).toHaveLength(40)
    expect(rank(many, '', 5)).toHaveLength(5)
  })
})

describe('the matched runs', () => {
  it('cut the field so the interface can show why it matched', () => {
    const [hit] = rank([note('a.md', 'Refonte ORS')], 'ref')
    expect(hit.chunks).toEqual([
      { text: 'Ref', trouve: true },
      { text: 'onte ORS', trouve: false },
    ])
  })

  it('point at the right letter of an accented title', () => {
    // The fold keeps one character in, one out, so a position still means
    // something in the original string.
    const [hit] = rank([note('a.md', 'Réunion')], 'reu')
    expect(hit.chunks).toEqual([
      { text: 'Réu', trouve: true },
      { text: 'nion', trouve: false },
    ])
  })

  it('leave an empty query unmarked', () => {
    expect(rank([note('a.md', 'Une note')], '')[0].chunks).toEqual([
      { text: 'Une note', trouve: false },
    ])
  })
})

describe('folderOf', () => {
  it('gives the folder, and nothing at the vault root', () => {
    expect(folderOf('documentation/ors/api.md')).toBe('documentation/ors')
    expect(folderOf('note.md')).toBe('')
  })
})

describe('rankCommands', () => {
  const COMMANDS = [
    { id: 'settings', text: 'Ouvrir les réglages' },
    { id: 'sidebar', text: 'Plier le panneau latéral' },
    { id: 'undo', text: 'Annuler la dernière opération' },
  ]
  const ids = (q: string) => rankCommands(COMMANDS, q).map((h) => h.command.id)

  it('lists them all, in order, before anything is typed', () => {
    expect(ids('')).toEqual(['settings', 'sidebar', 'undo'])
  })

  it('finds a command by a subsequence, accents ignored', () => {
    expect(ids('reglag')).toEqual(['settings'])
    expect(ids('derniere')).toEqual(['undo'])
  })

  it('cuts the label for highlighting, as for a note', () => {
    const [hit] = rankCommands(COMMANDS, 'annul')
    expect(hit.chunks[0]).toEqual({ text: 'Annul', trouve: true })
  })
})
