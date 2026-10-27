import { describe, expect, it } from 'vitest'
import { cutExcerpt, START_MARK as D, END_MARK as F } from './search'

describe('cutExcerpt', () => {
  it('tells the matched passages from the rest', () => {
    expect(cutExcerpt(`avant ${D}trouve${F} après`)).toEqual([
      { text: 'avant ', trouve: false },
      { text: 'trouve', trouve: true },
      { text: ' après', trouve: false },
    ])
  })

  it('handles several matches', () => {
    const r = cutExcerpt(`${D}a${F} et ${D}b${F}`)
    expect(r.filter((m) => m.trouve).map((m) => m.text)).toEqual(['a', 'b'])
  })

  it('drops the empty pieces', () => {
    // A match at the very start produces an empty first part.
    expect(cutExcerpt(`${D}debut${F} suite`)[0]).toEqual({
      text: 'debut',
      trouve: true,
    })
  })

  it('returns an unmarked excerpt as it stands', () => {
    expect(cutExcerpt('rien ici')).toEqual([{ text: 'rien ici', trouve: false }])
  })
})
