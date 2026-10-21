import { describe, expect, it } from 'vitest'
import { isTracked, seedFiles, shapeOf } from './onboarding'

describe('shapeOf', () => {
  it('recognises an Obsidian vault by its configuration folder', () => {
    expect(shapeOf(['.obsidian/app.json', 'notes/a.md'])).toBe('obsidian')
  })

  it('recognises a plain Markdown folder', () => {
    expect(shapeOf(['notes/a.md', 'readme.txt'])).toBe('markdown')
  })

  it('reports an empty folder as empty', () => {
    expect(shapeOf([])).toBe('empty')
    expect(shapeOf(['photo.png'])).toBe('empty')
  })
})

describe('isTracked', () => {
  it('detects a Git repository', () => {
    expect(isTracked(['.git/HEAD', 'notes/a.md'])).toBe(true)
    expect(isTracked(['.git'])).toBe(true)
  })

  it('does not mistake a .gitignore for a repository', () => {
    // A vault can carry rules without ever having been committed.
    expect(isTracked(['.gitignore', 'notes/a.md'])).toBe(false)
  })
})

describe('seedFiles', () => {
  const files = seedFiles(new Date('2026-10-21T10:00:00Z'))

  it('seeds templates and one example, nothing else', () => {
    expect(files.map((f) => f.path)).toEqual([
      '_modeles/compte-rendu.md',
      '_modeles/checklist.md',
      'notes/exemples-de-blocs.md',
    ])
  })

  it('creates no project and no action', () => {
    // Seeding invented data would corrupt the very indicators this application
    // exists to make trustworthy.
    const joined = files.map((f) => f.content).join('\n')
    expect(joined).not.toContain('type: projet')
    expect(joined).not.toContain('type: action')
  })

  it('writes frontmatter keys in French, as the vault expects', () => {
    expect(files[0].content).toContain('titre: Compte rendu de réunion')
    expect(files[0].content).toContain('pourType: reunion')
    expect(files[1].content).toContain('bloc: true')
  })
})
