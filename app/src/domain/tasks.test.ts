import { describe, expect, it } from 'vitest'
import { taskProgress, toggleTask, listTasks } from './tasks'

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

describe('listTasks', () => {
  it('reconnaît les formes GFM, indentées ou numérotées', () => {
    expect(listTasks(NOTE).map((t) => t.texte)).toEqual([
      'écrire',
      'relire',
      'sous-tâche',
      'numérotée',
      'majuscule',
    ])
  })

  it('lit l’état, majuscule comprise', () => {
    expect(listTasks(NOTE).map((t) => t.fait)).toEqual([
      false,
      true,
      false,
      false,
      true,
    ])
  })

  it('ignore ce qui est dans une clôture de code', () => {
    expect(listTasks(NOTE).some((t) => t.texte.includes('du code'))).toBe(false)
  })
})

describe('toggleTask', () => {
  const ligneDe = (texte: string) =>
    listTasks(NOTE).find((t) => t.texte === texte)!.ligne

  it('coche et décoche, sans toucher au reste', () => {
    const coche = toggleTask(NOTE, ligneDe('écrire'))
    expect(coche).toContain('- [x] écrire')
    expect(coche.split('\n').length).toBe(NOTE.split('\n').length)

    expect(toggleTask(coche, ligneDe('écrire'))).toBe(NOTE)
  })

  it('préserve l’indentation et la puce d’origine', () => {
    expect(toggleTask(NOTE, ligneDe('sous-tâche'))).toContain('  - [x] sous-tâche')
    expect(toggleTask(NOTE, ligneDe('numérotée'))).toContain('1. [x] numérotée')
  })

  /**
   * Le clic périmé : la note a changé entre le rendu et le clic. Ne rien
   * faire vaut mieux que corrompre une ligne sans rapport.
   */
  it('ne fait rien sur une ligne qui n’est pas une tâche', () => {
    expect(toggleTask(NOTE, 0)).toBe(NOTE)
    expect(toggleTask(NOTE, 9999)).toBe(NOTE)
  })
})

describe('taskProgress', () => {
  it('compte fait sur total', () => {
    expect(taskProgress(NOTE)).toEqual({ faites: 2, total: 5 })
  })

  it('rend null quand il n’y a aucune tâche — zéro sur zéro ne veut rien dire', () => {
    expect(taskProgress('## Rien\n\ndu texte')).toBeNull()
  })
})
