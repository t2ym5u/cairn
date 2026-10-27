import { describe, expect, it } from 'vitest'
import { avancementTaches, basculerTache, listerTaches } from './tasks'

const NOTE = `## Actions

- [ ] écrire
- [x] relire
  - [ ] sous-tâche
1. [ ] numérotée

\`\`\`md
- [ ] pas une tâche : c'est du code
\`\`\`

* [X] majuscule
`

describe('listerTaches', () => {
  it('reconnaît les formes GFM, indentées ou numérotées', () => {
    expect(listerTaches(NOTE).map((t) => t.texte)).toEqual([
      'écrire',
      'relire',
      'sous-tâche',
      'numérotée',
      'majuscule',
    ])
  })

  it('lit l’état, majuscule comprise', () => {
    expect(listerTaches(NOTE).map((t) => t.fait)).toEqual([
      false,
      true,
      false,
      false,
      true,
    ])
  })

  it('ignore ce qui est dans une clôture de code', () => {
    expect(listerTaches(NOTE).some((t) => t.texte.includes('du code'))).toBe(false)
  })
})

describe('basculerTache', () => {
  const ligneDe = (texte: string) =>
    listerTaches(NOTE).find((t) => t.texte === texte)!.ligne

  it('coche et décoche, sans toucher au reste', () => {
    const coche = basculerTache(NOTE, ligneDe('écrire'))
    expect(coche).toContain('- [x] écrire')
    expect(coche.split('\n').length).toBe(NOTE.split('\n').length)

    expect(basculerTache(coche, ligneDe('écrire'))).toBe(NOTE)
  })

  it('préserve l’indentation et la puce d’origine', () => {
    expect(basculerTache(NOTE, ligneDe('sous-tâche'))).toContain('  - [x] sous-tâche')
    expect(basculerTache(NOTE, ligneDe('numérotée'))).toContain('1. [x] numérotée')
  })

  /**
   * Le clic périmé : la note a changé entre le rendu et le clic. Ne rien
   * faire vaut mieux que corrompre une ligne sans rapport.
   */
  it('ne fait rien sur une ligne qui n’est pas une tâche', () => {
    expect(basculerTache(NOTE, 0)).toBe(NOTE)
    expect(basculerTache(NOTE, 9999)).toBe(NOTE)
  })
})

describe('avancementTaches', () => {
  it('compte fait sur total', () => {
    expect(avancementTaches(NOTE)).toEqual({ faites: 2, total: 5 })
  })

  it('rend null quand il n’y a aucune tâche — zéro sur zéro ne veut rien dire', () => {
    expect(avancementTaches('## Rien\n\ndu texte')).toBeNull()
  })
})
