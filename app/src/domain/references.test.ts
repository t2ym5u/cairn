/**
 * One vault format for the application and the Obsidian plugin (ADR-0019).
 *
 * The plugin and TaskNotes write a subject as a list of links; the
 * application used to read `["[[refonte]]"]` as the string `[[refonte]]` —
 * attached to nothing — and write it back as that string on the first save.
 */
import { describe, expect, it } from 'vitest'
import { split, toEntity, toFile } from './frontmatter'
import { findTarget, linkTargets, resolveAll, resolveReferences } from './references'
import type { Entity } from './types'

const read = (id: string, raw: string) => toEntity(id, raw, '2026-12-30')
const project = (e: Entity) => (e as { project?: string }).project
const disk = (e: Entity) => split(toFile(e)).data

const action = `---
type: action
titre: Relancer le fournisseur
statut: a-faire
projet:
  - "[[refonte]]"
---
`
const refonte = read('projets/refonte.md', '---\ntype: projet\ntitre: Refonte\n---\n')

describe('linkTargets', () => {
  it('reads a link, a list of links, an alias and a heading', () => {
    expect(linkTargets('[[refonte]]')).toEqual(['refonte'])
    expect(linkTargets(['[[projets/refonte|La refonte]]', '[[b#Jalons]]'])).toEqual([
      'projets/refonte',
      'b',
    ])
  })

  it('refuses anything not written as links', () => {
    expect(linkTargets('projets/refonte.md')).toBeNull()
    expect(linkTargets(['[[a]]', 'b'])).toBeNull()
    expect(linkTargets(undefined)).toBeNull()
  })
})

describe('findTarget', () => {
  const ids = ['projets/refonte.md', 'notes/refonte.md', 'projets/migration.md']

  it('takes a path, with or without its extension', () => {
    expect(findTarget('projets/refonte', ids)).toBe('projets/refonte.md')
    expect(findTarget('projets/migration.md', ids)).toBe('projets/migration.md')
  })

  it('takes a file name when only one note bears it', () => {
    expect(findTarget('migration', ids)).toBe('projets/migration.md')
  })

  it('guesses nothing when two notes bear the name', () => {
    expect(findTarget('refonte', ids)).toBeUndefined()
  })
})

describe('a subject written as a link', () => {
  it('is read as its target, not as the text of the link', () => {
    expect(project(read('actions/relancer.md', action))).toBe('refonte')
  })

  it('is resolved to the path of the subject against the vault', () => {
    const [a] = resolveAll([read('actions/relancer.md', action), refonte])
    expect(project(a)).toBe('projets/refonte.md')
  })

  it('stays as written when no note bears that name', () => {
    const [a] = resolveAll([read('actions/relancer.md', action)])
    expect(project(a)).toBe('refonte')
  })

  it('goes back to disk exactly as it came when left unchanged', () => {
    const [a] = resolveAll([read('actions/relancer.md', action), refonte])
    const done = { ...a, status: 'termine' } as Entity
    expect(disk(done).projet).toEqual(['[[refonte]]'])
    expect(disk(done).statut).toBe('termine')
  })

  it('is written as a path once moved to another subject', () => {
    const [a] = resolveAll([read('actions/relancer.md', action), refonte])
    const moved = { ...a, project: 'projets/migration.md' } as Entity
    expect(disk(moved).projet).toBe('projets/migration.md')
  })

  it('keeps an edit made before the vault was resolved', () => {
    const a = { ...read('actions/relancer.md', action), project: 'projets/migration.md' }
    const r = resolveReferences(a as Entity, ['projets/refonte.md'])
    expect(project(r)).toBe('projets/migration.md')
  })

  it('works for the subjects of a meeting, a list', () => {
    const meeting = read(
      'reunions/point.md',
      '---\ntype: reunion\ntitre: Point\nprojets:\n  - "[[refonte]]"\n  - "[[projets/migration]]"\n---\n',
    )
    const migration = read('projets/migration.md', '---\ntype: projet\n---\n')
    const [m] = resolveAll([meeting, refonte, migration])
    expect((m as { projects: string[] }).projects).toEqual([
      'projets/refonte.md',
      'projets/migration.md',
    ])
    expect(disk(m).projets).toEqual(['[[refonte]]', '[[projets/migration]]'])
  })
})

describe('a subject written as a path', () => {
  it('reads and writes as before, with nothing remembered', () => {
    const e = read('actions/a.md', '---\ntype: action\nprojet: projets/refonte.md\n---\n')
    expect(project(e)).toBe('projets/refonte.md')
    expect(e.references).toBeUndefined()
    expect(disk(e).projet).toBe('projets/refonte.md')
  })
})
