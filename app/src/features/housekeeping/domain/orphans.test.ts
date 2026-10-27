import { describe, expect, it } from 'vitest'
import { orphans, referenced } from './orphans'

describe('referenced', () => {
  it('picks up an image, a link and an `img` tag', () => {
    const vues = referenced([
      '![](_fichiers/a.png)',
      '[le contrat](_fichiers/b.pdf)',
      '<img src="_fichiers/c.svg" alt="x">',
    ])
    expect([...vues].sort()).toEqual([
      '_fichiers/a.png',
      '_fichiers/b.pdf',
      '_fichiers/c.svg',
    ])
  })

  /** The preview rewrites paths as `asset:`: the reference is the same. */
  it('brings an `asset:` URL back to its path in the vault', () => {
    expect([...referenced(['![](asset://localhost/_fichiers/a.png)'])]).toEqual([
      '_fichiers/a.png',
    ])
  })

  it('normalises a relative path, an anchor and a query', () => {
    expect([...referenced(['![](./_fichiers/a.png#page=2)'])]).toEqual([
      '_fichiers/a.png',
    ])
    expect([...referenced(['[x](_fichiers/b.pdf?v=2)'])]).toEqual(['_fichiers/b.pdf'])
  })

  it('decodes what is escaped in the URL', () => {
    expect([...referenced(['![](_fichiers/mon%20fichier.png)'])]).toEqual([
      '_fichiers/mon fichier.png',
    ])
  })

  it('leaves aside what is not in the vault', () => {
    expect([
      ...referenced(['[x](https://exemple.test/a.png)', '[y](mailto:a@b.c)']),
    ]).toEqual([])
  })
})

describe('orphans', () => {
  const fichiers = ['_fichiers/a.png', '_fichiers/b.pdf', '_fichiers/perdu.png']

  it('returns what no note cites any more', () => {
    const contenus = ['![](_fichiers/a.png)', '[c](_fichiers/b.pdf)']
    expect(orphans(fichiers, contenus, [])).toEqual(['_fichiers/perdu.png'])
  })

  /**
   * A recording belongs to its meeting through the `audio` field, not through
   * a link in the body: listing them all as orphans would bury the real ones.
   */
  it('does not count the audio recordings', () => {
    const avecAudio = [...fichiers, '_audio/2026-03-10.webm']
    expect(orphans(avecAudio, [], [])).not.toContain('_audio/2026-03-10.webm')
  })

  it('does not count a file cited by an `audio` field', () => {
    expect(orphans(['_fichiers/enreg.m4a'], [], ['_fichiers/enreg.m4a'])).toEqual([])
  })

  it('returns a sorted list, so it reads back', () => {
    expect(orphans(['_fichiers/z.png', '_fichiers/a.png'], [], [])).toEqual([
      '_fichiers/a.png',
      '_fichiers/z.png',
    ])
  })
})
