import { describe, expect, it } from 'vitest'
import { newEntity, toEntity, toFile } from '../src/core'
import { linkTargets, referencesAsLinks, resolveReferences } from '../src/references'

describe('linkTargets', () => {
  it('reads links, single or listed, with alias or heading', () => {
    expect(linkTargets('[[refonte]]')).toEqual(['refonte'])
    expect(linkTargets(['[[projets/refonte|La refonte]]', '[[b#Jalons]]'])).toEqual([
      'projets/refonte',
      'b',
    ])
  })
  it('is null for a plain path, or a list mixing paths and links', () => {
    expect(linkTargets('projets/refonte.md')).toBeNull()
    expect(linkTargets(['[[a]]', 'b'])).toBeNull()
    expect(linkTargets(undefined)).toBeNull()
  })
})

describe('resolveReferences', () => {
  const resolve = (t: string) => (t === 'refonte' ? 'projets/refonte.md' : null)
  const raw =
    '---\ntype: action\nstatut: a-faire\nprojet:\n  - "[[refonte]]"\n---\n\nCorps\n'
  const read = () => toEntity('actions/a.md', raw, '2026-11-02')

  it('gives the domain the path it compares against', () => {
    const { entity } = resolveReferences(read(), raw, resolve)
    expect((entity as { project?: string }).project).toBe('projets/refonte.md')
  })

  it('writes an untouched link back as it was', () => {
    const { entity, restore } = resolveReferences(read(), raw, resolve)
    const written = toFile(restore({ ...entity, status: 'fait' } as typeof entity))
    expect(written).toContain('[[refonte]]')
    expect(written).toContain('statut: fait')
  })

  it('lets a changed subject through', () => {
    const { entity, restore } = resolveReferences(read(), raw, resolve)
    const moved = restore({ ...entity, project: 'projets/autre.md' } as typeof entity)
    expect((moved as { project?: string }).project).toBe('projets/autre.md')
  })

  it('leaves a path-written subject alone', () => {
    const e = { ...newEntity('action', 'x', []), project: 'projets/refonte.md' }
    const file = toFile(e)
    const { entity } = resolveReferences(
      toEntity(e.id, file, '2026-11-02'),
      file,
      resolve,
    )
    expect((entity as { project?: string }).project).toBe('projets/refonte.md')
  })
})

describe('referencesAsLinks', () => {
  const linkOf = (p: string) => (p === 'projets/refonte.md' ? 'refonte' : null)

  it('writes a known subject as a list of one link, which reads back to the same path', () => {
    const e = { ...newEntity('action', 'x', []), project: 'projets/refonte.md' }
    const file = toFile(referencesAsLinks(e, linkOf))
    expect(file).toContain('[[refonte]]')
    const back = resolveReferences(toEntity(e.id, file, '2026-11-02'), file, (t) =>
      t === 'refonte' ? 'projets/refonte.md' : null,
    ).entity as { project?: string }
    expect(back.project).toBe('projets/refonte.md')
  })

  it('leaves an unknown path, and an absent subject, as they are', () => {
    const e = { ...newEntity('action', 'x', []), project: 'ailleurs.md' }
    expect((referencesAsLinks(e, linkOf) as { project?: unknown }).project).toBe(
      'ailleurs.md',
    )
    const none = newEntity('action', 'y', [])
    expect(referencesAsLinks(none, linkOf)).toEqual(none)
  })
})
