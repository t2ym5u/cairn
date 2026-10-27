import { describe, expect, it } from 'vitest'
import { orphans, referenced } from './orphans'

describe('referenced', () => {
  it('relève une image, un lien et une balise `img`', () => {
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

  /** L'aperçu réécrit les chemins en `asset:` : la référence est la même. */
  it('ramène une URL `asset:` à son chemin dans le coffre', () => {
    expect([...referenced(['![](asset://localhost/_fichiers/a.png)'])]).toEqual([
      '_fichiers/a.png',
    ])
  })

  it('normalise un chemin relatif, une anchor et une requête', () => {
    expect([...referenced(['![](./_fichiers/a.png#page=2)'])]).toEqual([
      '_fichiers/a.png',
    ])
    expect([...referenced(['[x](_fichiers/b.pdf?v=2)'])]).toEqual(['_fichiers/b.pdf'])
  })

  it('décode ce qui est échappé dans l’URL', () => {
    expect([...referenced(['![](_fichiers/mon%20fichier.png)'])]).toEqual([
      '_fichiers/mon fichier.png',
    ])
  })

  it('laisse de côté ce qui n’est pas dans le coffre', () => {
    expect([
      ...referenced(['[x](https://exemple.test/a.png)', '[y](mailto:a@b.c)']),
    ]).toEqual([])
  })
})

describe('orphans', () => {
  const fichiers = ['_fichiers/a.png', '_fichiers/b.pdf', '_fichiers/perdu.png']

  it('rend ce que plus aucune note ne cite', () => {
    const contenus = ['![](_fichiers/a.png)', '[c](_fichiers/b.pdf)']
    expect(orphans(fichiers, contenus, [])).toEqual(['_fichiers/perdu.png'])
  })

  /**
   * Un enregistrement appartient à sa réunion par le champ `audio`, pas par un
   * lien dans le corps : tous les lister comme orphans enterrerait les vrais.
   */
  it('ne compte pas les enregistrements audio', () => {
    const avecAudio = [...fichiers, '_audio/2026-03-10.webm']
    expect(orphans(avecAudio, [], [])).not.toContain('_audio/2026-03-10.webm')
  })

  it('ne compte pas un fichier cité par un champ `audio`', () => {
    expect(orphans(['_fichiers/enreg.m4a'], [], ['_fichiers/enreg.m4a'])).toEqual([])
  })

  it('rend une liste triée, pour qu’elle se relise', () => {
    expect(orphans(['_fichiers/z.png', '_fichiers/a.png'], [], [])).toEqual([
      '_fichiers/a.png',
      '_fichiers/z.png',
    ])
  })
})
