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
  it('recognises an untriaged capture', () => {
    expect(isCapture(n('inbox/a.md', 'type: note\ntags: [capture]'))).toBe(true)
  })

  it('does not confuse an ordinary note or a typed one', () => {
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

  it('returns the steps in order, from what scatters most', () => {
    expect(review(coffre, CTX).map((g) => g.etape)).toEqual([
      'inbox',
      'orphans',
      'sansEcheance',
      'attente',
      'dormants',
    ])
  })

  /** « 0 orphan notes » rewards nobody and lengthens a list whose shortness
   * is the whole point. */
  it('drops the empty steps', () => {
    const propre = [n('p.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(1)}`)]
    expect(review(propre, CTX)).toEqual([])
    expect(toSettle(review(propre, CTX))).toBe(0)
  })

  it('does not count a capture twice', () => {
    const g = review(coffre, CTX)
    const orphans = g.find((x) => x.etape === 'orphans')!.entities.map((e) => e.id)
    expect(orphans).toEqual(['notes/libre.md'])
  })

  it('keeps only open actions with no due date', () => {
    const ids = review(coffre, CTX)
      .find((g) => g.etape === 'sansEcheance')!
      .entities.map((e) => e.id)
    expect(ids).toEqual(['a1.md'])
  })

  it('counts what is left to settle', () => {
    expect(toSettle(review(coffre, CTX))).toBe(5)
  })
})

describe('projectsBeyond', () => {
  const actifs = (n_: number) =>
    Array.from({ length: n_ }, (_, i) =>
      n(`p${i}.md`, `type: projet\nstatut: actif\nmodifie: ${ilYA(i)}`),
    )

  it('returns nothing until the limit is passed', () => {
    expect(projectsBeyond(actifs(5), 5)).toEqual([])
  })

  /**
   * The order is the recommendation: what has gone untouched for a month is
   * what should be paused, not what was just opened.
   */
  it('offers the least recently touched first', () => {
    const out = projectsBeyond(actifs(8), 5)
    expect(out).toHaveLength(3)
    expect(out.map((p) => p.id)).toEqual(['p7.md', 'p6.md', 'p5.md'])
  })

  it('ignores projects that are not active', () => {
    const coffre = [...actifs(3), n('x.md', 'type: projet\nstatut: en-pause')]
    expect(projectsBeyond(coffre, 2)).toHaveLength(1)
  })
})

describe('la cadence', () => {
  it('compte les jours en calendrier', () => {
    expect(daysSince(ilYA(7), MAINTENANT)).toBe(7)
    expect(daysSince(ilYA(0), MAINTENANT)).toBe(0)
  })

  it('crosses a daylight-saving change without drifting', () => {
    // 25 October 2026 is a European daylight-saving change.
    expect(daysSince('2026-10-20', Date.parse('2026-10-27T12:00:00'))).toBe(7)
  })

  /** The first review is the one that matters most: waiting a week to offer
   * it wastes that week. */
  it('is due when there has never been one', () => {
    expect(reviewDue('', 7, MAINTENANT)).toBe(true)
  })

  it('is due once the cadence has passed, not before', () => {
    expect(reviewDue(ilYA(6), 7, MAINTENANT)).toBe(false)
    expect(reviewDue(ilYA(7), 7, MAINTENANT)).toBe(true)
  })

  it('is due on an unreadable date, rather than staying silent', () => {
    expect(reviewDue('pas une date', 7, MAINTENANT)).toBe(true)
  })
})

describe('stalledActions', () => {
  it('picks up what has been sitting too long, oldest first', () => {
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

  it('keeps only what is sitting, oldest first', () => {
    expect(languishingCaptures(coffre, 3, MAINTENANT).map((e) => e.id)).toEqual([
      'inbox/vieille.md',
    ])
  })

  /**
   * The capture itself is never refused — an exception we own up to, against
   * ADR-0014's « the model refuses ». Blocking the fastest path to jotting
   * something down is how the idea gets lost.
   */
  it('lets through what has just been captured', () => {
    expect(languishingCaptures(coffre, 3, MAINTENANT).map((e) => e.id)).not.toContain(
      'inbox/hier.md',
    )
  })

  it('does not count a note already triaged', () => {
    expect(languishingCaptures(coffre, 3, MAINTENANT).map((e) => e.id)).not.toContain(
      'notes/triee.md',
    )
  })
})
