import { describe, expect, it } from 'vitest'
import { toEntity } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import {
  toSettle,
  stalledActions,
  languishingCaptures,
  isCapture,
  daysSince,
  projectsBeyond,
  review,
  reviewDue,
} from './review'

const MAINTENANT = Date.parse('2026-10-27T12:00:00')
const ilYA = (jours: number) =>
  new Date(MAINTENANT - jours * 86_400_000).toISOString().slice(0, 10)

const n = (id: string, front: string): Entity =>
  toEntity(id, `---\n${front}\n---\n`, '2026-01-01')

const CTX = { dormantThreshold: 30, projectLimit: 5, maintenant: MAINTENANT }

describe('isCapture', () => {
  it('reconnaît une capture non triée', () => {
    expect(isCapture(n('inbox/a.md', 'type: note\ntags: [capture]'))).toBe(true)
  })

  it('ne confond pas une note ordinaire ni une note typée', () => {
    expect(isCapture(n('a.md', 'type: note'))).toBe(false)
    expect(isCapture(n('a.md', 'type: action\ntags: [capture]'))).toBe(false)
  })
})

describe('review', () => {
  const coffre = [
    n('inbox/c1.md', 'type: note\ntags: [capture]'),
    n('notes/libre.md', 'type: note'),
    n('notes/rattachee.md', 'type: note\nprojet: p1.md'),
    n('a1.md', 'type: action\nstatut: a-faire'),
    n('a2.md', `type: action\nstatut: a-faire\necheance: ${ilYA(-5)}`),
    n('a3.md', 'type: action\nstatut: en-attente\nattendDe: Marie'),
    n('a4.md', 'type: action\nstatut: fait'),
    n('p1.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(60)}`),
    n('p2.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(1)}`),
  ]

  it('rend les étapes dans l’ordre, de ce qui disperse le plus', () => {
    expect(review(coffre, CTX).map((g) => g.etape)).toEqual([
      'inbox',
      'orphans',
      'sansEcheance',
      'attente',
      'dormants',
    ])
  })

  /** « 0 note orpheline » ne récompense personne et rallonge une liste dont
   * la brièveté est tout l'intérêt. */
  it('écarte les étapes vides', () => {
    const propre = [n('p.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(1)}`)]
    expect(review(propre, CTX)).toEqual([])
    expect(toSettle(review(propre, CTX))).toBe(0)
  })

  it('ne compte pas une capture deux fois', () => {
    const g = review(coffre, CTX)
    const orphans = g.find((x) => x.etape === 'orphans')!.entities.map((e) => e.id)
    expect(orphans).toEqual(['notes/libre.md'])
  })

  it('ne retient que les actions ouvertes sans échéance', () => {
    const ids = review(coffre, CTX)
      .find((g) => g.etape === 'sansEcheance')!
      .entities.map((e) => e.id)
    expect(ids).toEqual(['a1.md'])
  })

  it('compte ce qui reste à régler', () => {
    expect(toSettle(review(coffre, CTX))).toBe(5)
  })
})

describe('projectsBeyond', () => {
  const actifs = (n_: number) =>
    Array.from({ length: n_ }, (_, i) =>
      n(`p${i}.md`, `type: projet\nstatut: actif\nmodifie: ${ilYA(i)}`),
    )

  it('ne rend rien tant que la limite n’est pas dépassée', () => {
    expect(projectsBeyond(actifs(5), 5)).toEqual([])
  })

  /**
   * L'ordre est la recommandation : ce qu'on n'a pas touché depuis un mois
   * est ce qu'il faut mettre en pause, pas ce qu'on vient d'ouvrir.
   */
  it('propose d’abord les moins récemment touchés', () => {
    const out = projectsBeyond(actifs(8), 5)
    expect(out).toHaveLength(3)
    expect(out.map((p) => p.id)).toEqual(['p7.md', 'p6.md', 'p5.md'])
  })

  it('ignore les projets qui ne sont pas actifs', () => {
    const coffre = [...actifs(3), n('x.md', 'type: projet\nstatut: en-pause')]
    expect(projectsBeyond(coffre, 2)).toHaveLength(1)
  })
})

describe('la cadence', () => {
  it('compte les jours en calendrier', () => {
    expect(daysSince(ilYA(7), MAINTENANT)).toBe(7)
    expect(daysSince(ilYA(0), MAINTENANT)).toBe(0)
  })

  it('traverse un changement d’heure sans décaler', () => {
    // Le 25 octobre 2026 est un changement d'heure européen.
    expect(daysSince('2026-10-20', Date.parse('2026-10-27T12:00:00'))).toBe(7)
  })

  /** La première review est celle qui compte le plus : attendre une semaine
   * pour la propose gâche cette semaine. */
  it('est due quand il n’y en a jamais eu', () => {
    expect(reviewDue('', 7, MAINTENANT)).toBe(true)
  })

  it('est due passé la cadence, pas avant', () => {
    expect(reviewDue(ilYA(6), 7, MAINTENANT)).toBe(false)
    expect(reviewDue(ilYA(7), 7, MAINTENANT)).toBe(true)
  })

  it('est due sur une date illisible, plutôt que de se taire', () => {
    expect(reviewDue('pas une date', 7, MAINTENANT)).toBe(true)
  })
})

describe('stalledActions', () => {
  it('relève ce qui traîne depuis trop longtemps, le plus vieux d’abord', () => {
    const coffre = [
      n('vieille.md', `type: action\nstatut: a-faire\ncree: ${ilYA(300)}`),
      n('ancienne.md', `type: action\nstatut: en-cours\ncree: ${ilYA(120)}`),
      n('fraiche.md', `type: action\nstatut: a-faire\ncree: ${ilYA(10)}`),
      n('faite.md', `type: action\nstatut: fait\ncree: ${ilYA(300)}`),
    ]
    expect(stalledActions(coffre, 90, MAINTENANT).map((a) => a.id)).toEqual([
      'vieille.md',
      'ancienne.md',
    ])
  })
})

describe('languishingCaptures', () => {
  const coffre = [
    n('inbox/vieille.md', `type: note\ntags: [capture]\ncree: ${ilYA(10)}`),
    n('inbox/hier.md', `type: note\ntags: [capture]\ncree: ${ilYA(1)}`),
    n('notes/triee.md', `type: note\ncree: ${ilYA(10)}`),
  ]

  it('ne retient que ce qui traîne, la plus ancienne d’abord', () => {
    expect(languishingCaptures(coffre, 3, MAINTENANT).map((e) => e.id)).toEqual([
      'inbox/vieille.md',
    ])
  })

  /**
   * La capture elle-même n'est jamais refusée — exception assumée au « le
   * modèle refuse » d'ADR-0014. Bloquer le chemin le plus rapide pour noter
   * quelque chose, c'est ainsi qu'on perd l'idée.
   */
  it('laisse passer ce qui vient d’être capturé', () => {
    expect(languishingCaptures(coffre, 3, MAINTENANT).map((e) => e.id)).not.toContain(
      'inbox/hier.md',
    )
  })

  it('ne compte pas une note déjà triée', () => {
    expect(languishingCaptures(coffre, 3, MAINTENANT).map((e) => e.id)).not.toContain(
      'notes/triee.md',
    )
  })
})
