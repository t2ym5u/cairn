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

  it('seeds templates and examples, nothing else', () => {
    expect(files.map((f) => f.path)).toEqual([
      '_modeles/compte-rendu.md',
      '_modeles/checklist.md',
      'notes/coffre-markdown.md',
      'notes/exemples-de-blocs.md',
    ])
  })

  /**
   * The rule the vault note nearly broke: **everything seeded is a `note`**.
   * Seeding an example decision would add one to the decision count, and
   * corrupt the very indicators this application exists to make trustworthy.
   */
  it('seeds nothing but notes, whatever the language', () => {
    for (const locale of ['fr', 'en'] as const) {
      for (const f of seedFiles(new Date('2026-10-21'), locale)) {
        expect(f.content).toContain('type: note')
      }
    }
  })

  /** The example note must point only at what is seeded alongside it. */
  it('ne contient aucun lien mort', () => {
    const semes = new Set(files.map((f) => f.path.replace(/\.md$/, '')))
    for (const f of files) {
      // Code is not prose: a `[[…]]` quoted as an example is not a link, and
      // counting it would make a permanent false positive.
      const prose = f.content.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '')
      for (const m of prose.matchAll(/\[\[([^\]|#]+)/g)) {
        expect({ lien: m[1].trim(), existe: semes.has(m[1].trim()) }).toEqual({
          lien: m[1].trim(),
          existe: true,
        })
      }
    }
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

describe('seedFiles, par langue', () => {
  it('translates the prose and leaves the format in place', () => {
    const en = seedFiles(new Date('2026-10-21'), 'en')
    const exemple = en.find((f) => f.path.endsWith('block-examples.md'))!

    // La prose suit la langue…
    expect(exemple.content).toContain('Query block')
    // …but the frontmatter keys and the `hub` grammar stay the format.
    expect(exemple.content).toContain('titre: Block examples')
    expect(exemple.content).toContain('vue: table')
    expect(exemple.content).toContain('statuts: [a-faire, en-cours]')
  })

  it('keeps the `_modeles/` folder, which the application looks up by name', () => {
    for (const locale of ['fr', 'en'] as const) {
      const modeles = seedFiles(new Date('2026-10-21'), locale).filter((f) =>
        f.path.startsWith('_modeles/'),
      )
      expect(modeles).toHaveLength(2)
    }
  })

  it('still invents no project and no action', () => {
    for (const locale of ['fr', 'en'] as const) {
      for (const f of seedFiles(new Date('2026-10-21'), locale)) {
        expect(f.content).toContain('type: note')
      }
    }
  })
})
