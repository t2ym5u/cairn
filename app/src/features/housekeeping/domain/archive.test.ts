import { describe, expect, it } from 'vitest'
import { versEntite } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import {
  archivables,
  cheminArchive,
  cheminRestaure,
  estArchivee,
  laissesEnPlan,
} from './archive'

const MAINTENANT = Date.parse('2026-10-27T12:00:00Z')
const ilYA = (jours: number) =>
  new Date(MAINTENANT - jours * 86_400_000).toISOString().slice(0, 10)

const n = (id: string, front: string): Entity =>
  versEntite(id, `---\n${front}\n---\n`, '2026-01-01')

describe('les chemins', () => {
  it('range sous `archive/` en gardant le chemin d’origine', () => {
    expect(cheminArchive('projets/refonte.md')).toBe('archive/projets/refonte.md')
  })

  it('ne range pas deux fois', () => {
    expect(cheminArchive('archive/projets/a.md')).toBe('archive/projets/a.md')
  })

  it('sait ressortir une note', () => {
    expect(cheminRestaure('archive/projets/a.md')).toBe('projets/a.md')
    expect(cheminRestaure('projets/a.md')).toBe('projets/a.md')
  })

  it('reconnaît ce qui est archivé, sans confondre un préfixe', () => {
    expect(estArchivee('archive/a.md')).toBe(true)
    expect(estArchivee('archives-2024/a.md')).toBe(false)
  })
})

describe('archivables', () => {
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

  it('ne propose que ce qui est réglé **et** oublié', () => {
    expect(archivables(coffre, 180, MAINTENANT).map((e) => e.id)).toEqual([
      'p1.md',
      'a1.md',
    ])
  })

  /** Un projet clos hier est encore dans les conversations. */
  it('laisse tranquille ce qui vient d’être réglé', () => {
    expect(archivables(coffre, 180, MAINTENANT).map((e) => e.id)).not.toContain('p2.md')
  })

  /**
   * Une décision reste utile longtemps après le projet qu'elle a tranché —
   * c'est même la raison de l'avoir écrite.
   */
  it('ne propose jamais une décision, une réunion ni une note', () => {
    const ids = archivables(coffre, 180, MAINTENANT).map((e) => e.id)
    expect(ids).not.toContain('d1.md')
    expect(ids).not.toContain('r1.md')
  })

  it('ne repropose pas ce qui est déjà archivé', () => {
    expect(archivables(coffre, 180, MAINTENANT).map((e) => e.id)).not.toContain(
      'archive/p0.md',
    )
  })

  it('respecte un autre délai', () => {
    expect(archivables(coffre, 5, MAINTENANT).map((e) => e.id)).toContain('p2.md')
  })
})

describe('laissesEnPlan', () => {
  const coffre = [
    n('p.md', 'type: projet\nstatut: termine'),
    n('ouverte.md', 'type: action\nstatut: a-faire\nprojet: p.md'),
    n('attente.md', 'type: action\nstatut: en-attente\nprojet: p.md'),
    n('faite.md', 'type: action\nstatut: fait\nprojet: p.md'),
    n('ailleurs.md', 'type: action\nstatut: a-faire\nprojet: autre.md'),
  ]

  /**
   * Archiver un projet en emportant ses actions vivantes en silence, c'est
   * ainsi qu'un système perd du travail. On les montre, on ne cascade pas.
   */
  it('signale le travail vivant rattaché à ce qui part', () => {
    expect(
      laissesEnPlan(coffre, ['p.md'])
        .map((e) => e.id)
        .sort(),
    ).toEqual(['attente.md', 'ouverte.md'])
  })

  it('ne compte pas ce qui est déjà réglé, ni ce qui est ailleurs', () => {
    const ids = laissesEnPlan(coffre, ['p.md']).map((e) => e.id)
    expect(ids).not.toContain('faite.md')
    expect(ids).not.toContain('ailleurs.md')
  })
})
