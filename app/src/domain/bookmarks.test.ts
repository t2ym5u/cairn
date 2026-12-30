import { describe, expect, it } from 'vitest'
import {
  addBookmark,
  bookmarkTarget,
  openableBookmarks,
  readBookmarks,
  removeBookmark,
  renameBookmark,
  setBookmark,
} from './bookmarks'
import { toEntity, toFile } from './frontmatter'

const B = { Confluence: 'https://wiki/x', Spec: '~/doc/spec.pdf' }

describe('readBookmarks', () => {
  it('reads a mapping as labelled addresses', () => {
    expect(readBookmarks({ Wiki: 'https://w', Port: 8080 })).toEqual({
      Wiki: 'https://w',
      Port: '8080',
    })
  })

  it('keeps an empty row: it is being filled', () => {
    expect(readBookmarks({ Wiki: null })).toEqual({ Wiki: '' })
  })

  it('declines anything that is not a mapping', () => {
    expect(readBookmarks(['https://a'])).toBeUndefined()
    expect(readBookmarks('https://a')).toBeUndefined()
    expect(readBookmarks({})).toBeUndefined()
  })
})

describe('bookmarkTarget', () => {
  it('hands anything with a scheme to the system as an address', () => {
    expect(bookmarkTarget('https://jira/browse/ORS-1')).toEqual({
      kind: 'url',
      url: 'https://jira/browse/ORS-1',
    })
    expect(bookmarkTarget('slack://channel?id=1')).toMatchObject({ kind: 'url' })
    expect(bookmarkTarget('mailto:a@b.c')).toMatchObject({ kind: 'url' })
  })

  it('treats everything else as a path', () => {
    expect(bookmarkTarget('~/doc/spec.pdf')).toEqual({
      kind: 'path',
      path: '~/doc/spec.pdf',
    })
    expect(bookmarkTarget('documents/plan.xlsx')).toMatchObject({ kind: 'path' })
  })

  it('has nothing to open in an empty row', () => {
    expect(bookmarkTarget('  ')).toBeNull()
  })
})

describe('bookmark rows', () => {
  it('adds a row under a free label rather than over an existing one', () => {
    expect(addBookmark({})).toEqual({ lien: '' })
    expect(Object.keys(addBookmark({ lien: '' }))).toEqual(['lien', 'lien 2'])
  })

  it('renames without moving the row', () => {
    expect(Object.keys(renameBookmark(B, 'Confluence', 'Wiki'))).toEqual(['Wiki', 'Spec'])
  })

  it('refuses an empty label, or one already taken', () => {
    // Taking a neighbour's label would drop its address without a word.
    expect(renameBookmark(B, 'Confluence', 'Spec')).toBe(B)
    expect(renameBookmark(B, 'Confluence', '  ')).toBe(B)
  })

  it('sets and removes', () => {
    expect(setBookmark(B, 'Spec', ' /a.pdf ')).toEqual({ ...B, Spec: '/a.pdf' })
    expect(setBookmark(B, 'Inconnu', '/a')).toBe(B)
    expect(removeBookmark(B, 'Spec')).toEqual({ Confluence: 'https://wiki/x' })
  })

  it('shows only the rows that lead somewhere', () => {
    expect(openableBookmarks({ A: 'https://a', B: '' })).toEqual([['A', 'https://a']])
    expect(openableBookmarks(undefined)).toEqual([])
  })
})

describe('liens: on disk', () => {
  it('round-trips under its French key', () => {
    const e = toEntity('n.md', '---\ntype: note\n---\n', '2026-01-01')
    const file = toFile({ ...e, bookmarks: B })
    expect(file).toContain('liens:')
    expect(toEntity('n.md', file, '2026-01-01').bookmarks).toEqual(B)
  })

  it('gives back a liens: it cannot read, as it was', () => {
    // Another tool's list of addresses is not ours to reinterpret — nor to drop.
    const raw = '---\ntype: note\nliens:\n  - https://a\n  - https://b\n---\n'
    const e = toEntity('n.md', raw, '2026-01-01')
    expect(e.bookmarks).toBeUndefined()
    expect(e.extra).toEqual({ liens: ['https://a', 'https://b'] })
    expect(toFile(e)).toContain('  - https://a')
  })
})
