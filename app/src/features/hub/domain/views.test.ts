import { describe, expect, it } from 'vitest'
import { toEntity } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { timeline, colonnes, calendarDate, grid } from './views'

const e = (id: string, front: string): Entity =>
  toEntity(id, `---\n${front}\n---\n`, '2026-01-01')

const ACTIONS = [
  e('a1.md', 'type: action\ntitre: Bêta\nstatut: a-faire\necheance: 2026-03-10'),
  e('a2.md', 'type: action\ntitre: Alpha\nstatut: fait\necheance: 2026-03-10'),
  e('a3.md', 'type: action\ntitre: Gamma\nstatut: a-faire'),
]

describe('calendarDate', () => {
  it('takes the due date of an action or a project', () => {
    expect(calendarDate(ACTIONS[0])).toBe('2026-03-10')
    expect(calendarDate(e('p.md', 'type: projet\necheance: 2026-05-01'))).toBe(
      '2026-05-01',
    )
  })

  it('takes the date of a meeting or a decision', () => {
    expect(calendarDate(e('r.md', 'type: reunion\ndate: 2026-02-02'))).toBe('2026-02-02')
    expect(calendarDate(e('d.md', 'type: decision\ndate: 2026-02-03'))).toBe('2026-02-03')
  })

  it('returns undefined for what has no place on a calendar', () => {
    expect(calendarDate(ACTIONS[2])).toBeUndefined()
    expect(calendarDate(e('n.md', 'type: note'))).toBeUndefined()
  })
})

describe('grille', () => {
  // March 2026 starts on a Sunday and ends on a Tuesday.
  const g = grid(ACTIONS, new Date('2026-03-15T12:00:00'))

  it('returns whole weeks, so the grid stays rectangular', () => {
    expect(g.length % 7).toBe(0)
    expect(new Date(`${g[0].date}T12:00:00`).getDay()).toBe(1)
  })

  it('covers the whole month and marks the overflow', () => {
    expect(g.some((j) => j.date === '2026-03-01')).toBe(true)
    expect(g.some((j) => j.date === '2026-03-31')).toBe(true)
    expect(g.find((j) => j.date === '2026-02-23')?.outsideMonth).toBe(true)
    expect(g.find((j) => j.date === '2026-03-15')?.outsideMonth).toBe(false)
  })

  it('puts every entity on its day, in alphabetical order', () => {
    const day = g.find((j) => j.date === '2026-03-10')!
    expect(day.entities.map((x) => x.title)).toEqual(['Alpha', 'Bêta'])
  })

  it('leaves aside what has no date', () => {
    expect(g.flatMap((j) => j.entities).map((x) => x.title)).not.toContain('Gamma')
  })
})

describe('colonnes', () => {
  const ORDER = ['a-faire', 'en-cours', 'fait', 'annule']

  it('honours the given order, not the alphabet', () => {
    const c = colonnes(ACTIONS, 'status', ORDER)
    expect(c.map((x) => x.value)).toEqual(['a-faire', 'fait'])
  })

  it('puts last what has no value, losing nothing', () => {
    const c = colonnes(ACTIONS, 'due', [])
    expect(c.at(-1)!.value).toBe('')
    expect(c.flatMap((x) => x.entities)).toHaveLength(3)
  })

  it('places the values it does not know after the known order', () => {
    const withIt = [...ACTIONS, e('a4.md', 'type: action\ntitre: Delta\nstatut: inconnu')]
    expect(colonnes(withIt, 'status', ORDER).map((x) => x.value)).toEqual([
      'a-faire',
      'fait',
      'inconnu',
    ])
  })
})

describe('timeline', () => {
  const entityList = [
    e('r1.md', 'type: reunion\ntitre: Janvier\ndate: 2026-01-10'),
    e('r2.md', 'type: reunion\ntitre: Mars\ndate: 2026-03-02'),
    e('r3.md', 'type: reunion\ntitre: Mars bis\ndate: 2026-03-20'),
    e('n.md', 'type: note\ntitre: Sans date'),
  ]

  it('groups by month, newest to oldest', () => {
    expect(timeline(entityList).map((m) => m.monthOf)).toEqual(['2026-03', '2026-01'])
  })

  it('orders each month newest to oldest', () => {
    expect(timeline(entityList)[0].entities.map((x) => x.title)).toEqual([
      'Mars bis',
      'Mars',
    ])
  })

  it('drops what has no date: an undated entry has no place', () => {
    expect(
      timeline(entityList)
        .flatMap((m) => m.entities)
        .map((x) => x.title),
    ).not.toContain('Sans date')
  })
})
