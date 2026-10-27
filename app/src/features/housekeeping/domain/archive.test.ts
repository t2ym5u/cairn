import { describe, expect, it } from 'vitest'
import { toEntity } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { archivable, archivePath, restoredPath, isArchived, leftBehind } from './archive'

const MAINTENANT = Date.parse('2026-10-27T12:00:00Z')
const ilYA = (jours: number) =>
  new Date(MAINTENANT - jours * 86_400_000).toISOString().slice(0, 10)

const n = (id: string, front: string): Entity =>
  toEntity(id, `---\n${front}\n---\n`, '2026-01-01')

describe('les chemins', () => {
  it('range sous `archive/` en gardant le chemin d’origine', () => {
    expect(archivePath('projets/refonte.md')).toBe('archive/projets/refonte.md')
  })

  it('ne range pas deux fois', () => {
    expect(archivePath('archive/projets/a.md')).toBe('archive/projets/a.md')
  })

  it('sait ressortir une note', () => {
    expect(restoredPath('archive/projets/a.md')).toBe('projets/a.md')
    expect(restoredPath('projets/a.md')).toBe('projets/a.md')
  })

  it('recognises what is archived, without confusing a prefix', () => {
    expect(isArchived('archive/a.md')).toBe(true)
    expect(isArchived('archives-2024/a.md')).toBe(false)
  })
})

describe('archivable', () => {
  const coffre = [
    n('p1.md', `type: projet\nstatut: termine\nmodifie: ${ilYA(400)}`),
    n('p2.md', `type: projet\nstatut: termine\nmodifie: ${ilYA(10)}`),
    n('p3.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(400)}`),
    n('a1.md', `type: action\nstatut: fait\nmodifie: ${ilYA(400)}`),
    n('a2.md', `type: action\nstatut: a-faire\nmodifie: ${ilYA(400)}`),
    n('d1.md', `type: decision\nmodifie: ${ilYA(400)}`),
    n('r1.md', `type: reunion\nmodifie: ${ilYA(400)}`),
    n('archive/p0.md', `type: projet\nstatut: termine\nmodifie: ${ilYA(400)}`),
  ]

  it('offers only what is settled **and** forgotten', () => {
    expect(archivable(coffre, 180, MAINTENANT).map((e) => e.id)).toEqual([
      'p1.md',
      'a1.md',
    ])
  })

  /** A project closed yesterday is still in the conversations. */
  it('leaves alone what has just been settled', () => {
    expect(archivable(coffre, 180, MAINTENANT).map((e) => e.id)).not.toContain('p2.md')
  })

  /**
   * A decision stays useful long after the project it settled — that is the
   * very reason for having written it down.
   */
  it('never offers a decision, a meeting or a note', () => {
    const ids = archivable(coffre, 180, MAINTENANT).map((e) => e.id)
    expect(ids).not.toContain('d1.md')
    expect(ids).not.toContain('r1.md')
  })

  it('does not offer again what is already archived', () => {
    expect(archivable(coffre, 180, MAINTENANT).map((e) => e.id)).not.toContain(
      'archive/p0.md',
    )
  })

  it('honours a different delay', () => {
    expect(archivable(coffre, 5, MAINTENANT).map((e) => e.id)).toContain('p2.md')
  })
})

describe('leftBehind', () => {
  const coffre = [
    n('p.md', 'type: projet\nstatut: termine'),
    n('ouverte.md', 'type: action\nstatut: a-faire\nprojet: p.md'),
    n('attente.md', 'type: action\nstatut: en-attente\nprojet: p.md'),
    n('faite.md', 'type: action\nstatut: fait\nprojet: p.md'),
    n('ailleurs.md', 'type: action\nstatut: a-faire\nprojet: autre.md'),
  ]

  /**
   * Archiving a project and silently taking its live actions with it is how a
   * system loses work. We show them; we do not cascade.
   */
  it('flags the live work attached to what is leaving', () => {
    expect(
      leftBehind(coffre, ['p.md'])
        .map((e) => e.id)
        .sort(),
    ).toEqual(['attente.md', 'ouverte.md'])
  })

  it('does not count what is already settled, nor what is elsewhere', () => {
    const ids = leftBehind(coffre, ['p.md']).map((e) => e.id)
    expect(ids).not.toContain('faite.md')
    expect(ids).not.toContain('ailleurs.md')
  })
})
