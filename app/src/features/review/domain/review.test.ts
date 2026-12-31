import { describe, expect, it } from 'vitest'
import { toEntity } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import {
  toSettle,
  stalledActions,
  languishingCaptures,
  isCapture,
  workingDaysSince,
  daysSince,
  projectsBeyond,
  review,
  reviewDue,
  meetingsWithoutFollowUp,
} from './review'

const NOW = Date.parse('2026-10-27T12:00:00')
const ilYA = (dayCount: number) =>
  new Date(NOW - dayCount * 86_400_000).toISOString().slice(0, 10)

const n = (id: string, front: string): Entity =>
  toEntity(id, `---\n${front}\n---\n`, '2026-01-01')

const CTX = { dormantThreshold: 30, projectLimit: 5, now: NOW }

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
  const vault = [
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
    expect(review(vault, CTX).map((g) => g.step)).toEqual([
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
    const cleaned = [n('p.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(1)}`)]
    expect(review(cleaned, CTX)).toEqual([])
    expect(toSettle(review(cleaned, CTX))).toBe(0)
  })

  it('does not count a capture twice', () => {
    const g = review(vault, CTX)
    const orphans = g.find((x) => x.step === 'orphans')!.entities.map((e) => e.id)
    expect(orphans).toEqual(['notes/libre.md'])
  })

  it('keeps only open actions with no due date', () => {
    const ids = review(vault, CTX)
      .find((g) => g.step === 'sansEcheance')!
      .entities.map((e) => e.id)
    expect(ids).toEqual(['a1.md'])
  })

  it('counts what is left to settle', () => {
    expect(toSettle(review(vault, CTX))).toBe(5)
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
    const vault = [...actifs(3), n('x.md', 'type: projet\nstatut: en-pause')]
    expect(projectsBeyond(vault, 2)).toHaveLength(1)
  })
})

describe('the cadence', () => {
  it('counts the days in calendar terms', () => {
    expect(daysSince(ilYA(7), NOW)).toBe(7)
    expect(daysSince(ilYA(0), NOW)).toBe(0)
  })

  it('crosses a daylight-saving change without drifting', () => {
    // 25 October 2026 is a European daylight-saving change.
    expect(daysSince('2026-10-20', Date.parse('2026-10-27T12:00:00'))).toBe(7)
  })

  /** The first review is the one that matters most: waiting a week to offer
   * it wastes that week. */
  it('is due when there has never been one', () => {
    expect(reviewDue('', 7, NOW)).toBe(true)
  })

  it('is due once the cadence has passed, not before', () => {
    expect(reviewDue(ilYA(6), 7, NOW)).toBe(false)
    expect(reviewDue(ilYA(7), 7, NOW)).toBe(true)
  })

  it('is due on an unreadable date, rather than staying silent', () => {
    expect(reviewDue('pas une date', 7, NOW)).toBe(true)
  })
})

describe('stalledActions', () => {
  it('picks up what has been sitting too long, oldest first', () => {
    const vault = [
      n('vieille.md', `type: action\nstatut: a-faire\ncree: ${ilYA(300)}`),
      n('ancienne.md', `type: action\nstatut: en-cours\ncree: ${ilYA(120)}`),
      n('fraiche.md', `type: action\nstatut: a-faire\ncree: ${ilYA(10)}`),
      n('faite.md', `type: action\nstatut: fait\ncree: ${ilYA(300)}`),
    ]
    expect(stalledActions(vault, 90, NOW).map((a) => a.id)).toEqual([
      'vieille.md',
      'ancienne.md',
    ])
  })
})

describe('languishingCaptures', () => {
  const vault = [
    n('inbox/vieille.md', `type: note\ntags: [capture]\ncree: ${ilYA(10)}`),
    n('inbox/hier.md', `type: note\ntags: [capture]\ncree: ${ilYA(1)}`),
    n('notes/triee.md', `type: note\ncree: ${ilYA(10)}`),
  ]

  it('keeps only what is sitting, oldest first', () => {
    expect(languishingCaptures(vault, 3, NOW).map((e) => e.id)).toEqual([
      'inbox/vieille.md',
    ])
  })

  /**
   * The capture itself is never refused — an exception we own up to, against
   * ADR-0014's « the model refuses ». Blocking the fastest path to jotting
   * something down is how the idea gets lost.
   */
  it('lets through what has just been captured', () => {
    expect(languishingCaptures(vault, 3, NOW).map((e) => e.id)).not.toContain(
      'inbox/hier.md',
    )
  })

  it('does not count a note already triaged', () => {
    expect(languishingCaptures(vault, 3, NOW).map((e) => e.id)).not.toContain(
      'notes/triee.md',
    )
  })
})

describe('workingDaysSince', () => {
  // 2026-10-26 is a Monday.
  const at = (iso: string) => Date.parse(`${iso}T09:00:00`)

  it('counts the weekdays after the last review', () => {
    expect(workingDaysSince('2026-10-26', at('2026-10-29'))).toBe(3)
  })

  it('steps over the weekend', () => {
    // Thursday to the following Monday is two working days, not four.
    expect(workingDaysSince('2026-10-29', at('2026-11-02'))).toBe(2)
  })

  it('does not advance across a Saturday or a Sunday', () => {
    // Reviewed on Friday: Saturday and Sunday add nothing.
    expect(workingDaysSince('2026-10-30', at('2026-10-31'))).toBe(0)
    expect(workingDaysSince('2026-10-30', at('2026-11-01'))).toBe(0)
    expect(workingDaysSince('2026-10-30', at('2026-11-02'))).toBe(1)
  })

  it('answers zero for today, and for a date in the future', () => {
    expect(workingDaysSince('2026-10-29', at('2026-10-29'))).toBe(0)
    expect(workingDaysSince('2026-11-30', at('2026-10-29'))).toBe(0)
  })

  it('answers null for a date it cannot read', () => {
    expect(workingDaysSince('pas une date')).toBeNull()
  })
})

describe('reviewDue, counted in working days', () => {
  const at = (iso: string) => Date.parse(`${iso}T09:00:00`)

  /*
   * The point of the option. Reviewed on Monday with a cadence of three, the
   * calendar count falls due on Thursday, then Sunday, then Wednesday — and a
   * reminder waiting on a Sunday is one met on Monday already late.
   */
  it('pins « every three days » to the week', () => {
    expect(reviewDue('2026-10-26', 3, at('2026-10-28'), 'working')).toBe(false)
    expect(reviewDue('2026-10-26', 3, at('2026-10-29'), 'working')).toBe(true)
    // Reviewed again on Thursday: due the following Tuesday, never a Sunday.
    expect(reviewDue('2026-10-29', 3, at('2026-11-01'), 'working')).toBe(false)
    expect(reviewDue('2026-10-29', 3, at('2026-11-03'), 'working')).toBe(true)
  })

  it('leaves the calendar count exactly as it was', () => {
    expect(reviewDue('2026-10-26', 3, at('2026-10-29'))).toBe(true)
    expect(reviewDue('2026-10-26', 3, at('2026-10-28'))).toBe(false)
  })

  it('still calls a vault that has never been reviewed due', () => {
    expect(reviewDue('', 3, at('2026-10-28'), 'working')).toBe(true)
  })
})

describe('meetingsWithoutFollowUp', () => {
  const meeting = (id: string, date: string, extra = '', body = '') =>
    toEntity(
      id,
      `---\ntype: reunion\ndate: ${date}\n${extra}\n---\n${body}`,
      '2026-01-01',
    )

  it('finds a recent meeting that produced nothing', () => {
    const m = meeting('reunions/vide.md', ilYA(3))
    expect(meetingsWithoutFollowUp([m], NOW).map((e) => e.id)).toEqual([
      'reunions/vide.md',
    ])
  })

  it('counts a linked action or decision as output', () => {
    const m = meeting('reunions/r.md', ilYA(3))
    const a = n('actions/a.md', 'type: action\nreunion: reunions/r.md')
    const d = n('decisions/d.md', 'type: decision\nreunion: reunions/r.md')
    expect(meetingsWithoutFollowUp([m, a], NOW)).toEqual([])
    expect(meetingsWithoutFollowUp([m, d], NOW)).toEqual([])
  })

  it('counts a task written in the minutes, not the empty one of the template', () => {
    const written = meeting(
      'reunions/r.md',
      ilYA(3),
      '',
      '## Actions\n\n- [ ] Envoyer le devis\n',
    )
    const template = meeting('reunions/t.md', ilYA(3), '', '## Actions\n\n- [ ]\n')
    expect(meetingsWithoutFollowUp([written, template], NOW).map((e) => e.id)).toEqual([
      'reunions/t.md',
    ])
  })

  it('looks only at meetings already held, in the last two weeks', () => {
    const old = meeting('reunions/vieille.md', ilYA(30))
    const coming = meeting('reunions/demain.md', ilYA(-1))
    expect(meetingsWithoutFollowUp([old, coming], NOW)).toEqual([])
  })

  it('counts a meeting held today, whatever the hour', () => {
    const m = meeting('reunions/ce-matin.md', ilYA(0))
    const tot = new Date(NOW)
    tot.setHours(0, 30, 0, 0)
    expect(meetingsWithoutFollowUp([m], tot.getTime()).map((e) => e.id)).toEqual([
      'reunions/ce-matin.md',
    ])
  })

  it('leaves out a meeting already settled as having no follow-up', () => {
    const m = meeting('reunions/r.md', ilYA(3), 'tags: [sans-suite]')
    expect(meetingsWithoutFollowUp([m], NOW)).toEqual([])
  })
})
