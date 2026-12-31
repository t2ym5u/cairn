import { describe, expect, it } from 'vitest'
import { isTracked, seedFiles, shapeOf, missingMethodFiles } from './onboarding'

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
      'notes/methode-de-travail.md',
    ])
  })

  /**
   * The method note sends the reader to the meeting template: its sections
   * are the ones the note describes, so the two must not drift apart.
   */
  it('seeds a meeting template with the sections the method note describes', () => {
    const fr = seedFiles(new Date('2026-10-21'), 'fr')
    const en = seedFiles(new Date('2026-10-21'), 'en')
    const template = fr.find((f) => f.path === '_modeles/compte-rendu.md')!.content
    for (const heading of [
      '## Objectif',
      '## Décisions',
      '## Actions',
      '## Points ouverts',
    ])
      expect(template).toContain(heading)
    const templateEn = en.find((f) => f.path === '_modeles/meeting-notes.md')!.content
    for (const heading of ['## Goal', '## Decisions', '## Actions', '## Open questions'])
      expect(templateEn).toContain(heading)
    expect(fr.find((f) => f.path === 'notes/methode-de-travail.md')!.content).toContain(
      '[[_modeles/compte-rendu]]',
    )
    expect(en.find((f) => f.path === 'notes/working-method.md')!.content).toContain(
      '[[_modeles/meeting-notes]]',
    )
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

  /** The example notes must point only at what is seeded alongside them. */
  it('contains no dead link, whatever the language', () => {
    for (const locale of ['fr', 'en'] as const) {
      const files = seedFiles(new Date('2026-10-21'), locale)
      const seeded = new Set(files.map((f) => f.path.replace(/\.md$/, '')))
      for (const f of files) {
        // Code is not prose: a `[[…]]` quoted as an example is not a link, and
        // counting it would make a permanent false positive.
        const prose = f.content.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '')
        for (const m of prose.matchAll(/\[\[([^\]|#]+)/g)) {
          expect({ link: m[1].trim(), exists: seeded.has(m[1].trim()) }).toEqual({
            link: m[1].trim(),
            exists: true,
          })
        }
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

describe('seedFiles, per language', () => {
  it('translates the prose and leaves the format in place', () => {
    const en = seedFiles(new Date('2026-10-21'), 'en')
    const example = en.find((f) => f.path.endsWith('block-examples.md'))!

    // La prose suit la spokenLang…
    expect(example.content).toContain('Query block')
    // …but the frontmatter keys and the `hub` grammar stay the format.
    expect(example.content).toContain('titre: Block examples')
    expect(example.content).toContain('vue: table')
    expect(example.content).toContain('statuts: [a-faire, en-cours]')
  })

  it('keeps the `_modeles/` folder, which the application looks up by name', () => {
    for (const locale of ['fr', 'en'] as const) {
      const models = seedFiles(new Date('2026-10-21'), locale).filter((f) =>
        f.path.startsWith('_modeles/'),
      )
      expect(models).toHaveLength(2)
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

describe('missingMethodFiles', () => {
  it('offers the method note and the minutes template to a vault that has neither', () => {
    expect(missingMethodFiles([{ id: 'projets/refonte.md' }]).map((f) => f.path)).toEqual(
      ['_modeles/compte-rendu.md', 'notes/methode-de-travail.md'],
    )
  })

  it('overwrites nothing, and keeps the vault’s own meeting template', () => {
    const vault = [
      { id: 'notes/methode-de-travail.md' },
      { id: '_modeles/mon-cr.md', pourType: 'reunion' },
    ]
    expect(missingMethodFiles(vault)).toEqual([])
  })

  it('speaks the interface’s language', () => {
    expect(missingMethodFiles([], new Date(), 'en').map((f) => f.path)).toEqual([
      '_modeles/meeting-notes.md',
      'notes/working-method.md',
    ])
  })
})
