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
  it('recognises GFM forms, indented or numbered', () => {
    expect(listTasks(NOTE).map((t) => t.textOf)).toEqual([
      'écrire',
      'relire',
      'sous-tâche',
      'numérotée',
      'majuscule',
    ])
  })

  it('reads the state, uppercase included', () => {
    expect(listTasks(NOTE).map((t) => t.fait)).toEqual([false, true, false, false, true])
  })

  it('ignores anything inside a code fence', () => {
    expect(listTasks(NOTE).some((t) => t.textOf.includes('du code'))).toBe(false)
  })
})

describe('toggleTask', () => {
  const lineOf = (textOf: string) =>
    listTasks(NOTE).find((t) => t.textOf === textOf)!.line

  it('ticks and unticks, leaving the rest alone', () => {
    const ticked = toggleTask(NOTE, lineOf('écrire'))
    expect(ticked).toContain('- [x] écrire')
    expect(ticked.split('\n').length).toBe(NOTE.split('\n').length)

    expect(toggleTask(ticked, lineOf('écrire'))).toBe(NOTE)
  })

  it('keeps the original indentation and bullet', () => {
    expect(toggleTask(NOTE, lineOf('sous-tâche'))).toContain('  - [x] sous-tâche')
    expect(toggleTask(NOTE, lineOf('numérotée'))).toContain('1. [x] numérotée')
  })

  /**
   * The stale click: the note changed between the render and the click. Doing
   * nothing beats corrupting an unrelated line.
   */
  it('does nothing on a line that is not a task', () => {
    expect(toggleTask(NOTE, 0)).toBe(NOTE)
    expect(toggleTask(NOTE, 9999)).toBe(NOTE)
  })
})

describe('taskProgress', () => {
  it('counts done out of total', () => {
    expect(taskProgress(NOTE)).toEqual({ faites: 2, total: 5 })
  })

  it('returns null when there is no task — zero out of zero means nothing', () => {
    expect(taskProgress('## Rien\n\ndu texte')).toBeNull()
  })
})
