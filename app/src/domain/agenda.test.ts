import { describe, expect, it } from 'vitest'
import {
  agenda,
  monthGrid,
  isoDay,
  decisionLog,
  mondayOf,
  byDay,
  resume,
  bucket,
} from './agenda'
import type { Action, Decision, Entity, Project, Meeting } from './types'
import en from '../i18n/en'
import fr from '../i18n/fr'

const NOW = Date.parse('2026-10-21T14:00:00')
/** Calendar day shifted by `n`, in local time — not an addition of milliseconds. */
const day = (n: number): string => {
  const d = new Date(NOW)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

const base = (id: string) => ({
  id,
  title: id,
  created: day(-60),
  modified: day(0),
  content: '',
  links: [],
  tags: [],
})
const action = (id: string, p: Partial<Action> = {}): Action => ({
  ...base(id),
  type: 'action',
  status: 'a-faire',
  origin: 'manuel',
  ...p,
})
const meeting = (id: string, p: Partial<Meeting> = {}): Meeting => ({
  ...base(id),
  type: 'reunion',
  date: day(0),
  participants: [],
  projects: [],
  ...p,
})
const project = (id: string, p: Partial<Project> = {}): Project => ({
  ...base(id),
  type: 'projet',
  status: 'actif',
  milestones: [],
  ...p,
})
const decision = (id: string, p: Partial<Decision> = {}): Decision => ({
  ...base(id),
  type: 'decision',
  date: day(0),
  context: '',
  choice: '',
  consequences: '',
  ...p,
})

describe('bucket', () => {
  it('buckets by the day, not by the hour', () => {
    // A due date of « today » does not turn overdue just because it is 2 p.m.
    expect(bucket(day(0), NOW)).toBe('aujourdhui')
    expect(bucket(day(-1), NOW)).toBe('retard')
    expect(bucket(day(3), NOW)).toBe('semaine')
    expect(bucket(day(7), NOW)).toBe('semaine')
    expect(bucket(day(8), NOW)).toBe('plus-tard')
    expect(bucket(undefined, NOW)).toBe('sans-date')
  })

  it('treats an unreadable date as no date at all', () => {
    expect(bucket('pas une date', NOW)).toBe('sans-date')
  })

  it('stays right across a daylight-saving change', () => {
    // 25 October 2026 is the European daylight-saving change. With an addition
    // of milliseconds, « in 7 days » landed a day too early.
    const watch = Date.parse('2026-10-21T14:00:00')
    expect(bucket('2026-10-28', watch)).toBe('semaine')
    expect(bucket('2026-10-29', watch)).toBe('plus-tard')
  })
})

describe('agenda', () => {
  it('drops closed actions', () => {
    const e: Entity[] = [action('faite', { status: 'fait', due: day(0) })]
    expect(agenda(e, NOW)).toEqual([])
  })

  it('does not show a past meeting as overdue', () => {
    // A meeting happened or it did not; it is never « overdue ».
    const e: Entity[] = [meeting('hier', { date: day(-2) })]
    expect(agenda(e, NOW)).toEqual([])
  })

  it('groups and orders by date within each bucket', () => {
    const e: Entity[] = [
      action('tard', { due: day(5) }),
      action('tot', { due: day(2) }),
      action('retard', { due: day(-3) }),
    ]
    const g = agenda(e, NOW)
    expect(g.map((x) => x.key)).toEqual(['retard', 'semaine'])
    expect(g[1].rows.map((l) => l.entity.id)).toEqual(['tot', 'tard'])
  })

  it('puts actions with no due date last', () => {
    const e: Entity[] = [action('sans'), action('avec', { due: day(1) })]
    expect(agenda(e, NOW).map((g) => g.key)).toEqual(['semaine', 'sans-date'])
  })
})

describe('decisionLog', () => {
  it('orders newest to oldest, grouped by month', () => {
    const e: Entity[] = [
      decision('vieille', { date: '2026-08-02' }),
      decision('recente', { date: '2026-10-15' }),
      decision('meme-mois', { date: '2026-10-03' }),
    ]
    const j = decisionLog(e)
    expect(j.map((m) => m.key)).toEqual(['2026-10', '2026-08'])
    expect(j[0].decisions.map((d) => d.id)).toEqual(['recente', 'meme-mois'])
  })

  it('filters by project', () => {
    const e: Entity[] = [
      decision('a', { project: 'p1' }),
      decision('b', { project: 'p2' }),
    ]
    expect(decisionLog(e, 'p1')[0].decisions.map((d) => d.id)).toEqual(['a'])
  })
})

describe('resume', () => {
  it('returns only the non-zero signals', () => {
    // An empty digest beats a list of zeroes.
    const e: Entity[] = [project('p'), action('a', { due: day(-1) })]
    const s = resume(e, NOW)
    expect(s.map((x) => x.key)).toEqual(['overdue'])
    expect(s[0].nombre).toBe(1)
  })

  it('says nothing about a vault where nothing is typed', () => {
    // Nothing to say while nothing is structured: the noise would put one off.
    const plain = (id: string): Entity => ({ ...base(id), type: 'note' })
    expect(resume([plain('n'), plain('m')], NOW)).toEqual([])
  })

  it('speaks for a vault that tracks actions but no project', () => {
    // Someone can follow actions and meetings without calling anything a
    // project. Withholding the summary from them was the guard overreaching.
    const s = resume([action('a', { due: day(-1) })], NOW)
    expect(s.map((x) => x.key)).toEqual(['overdue'])
  })

  it('flags dormant projects against the given threshold', () => {
    const e: Entity[] = [project('p', { modified: day(-90) })]
    expect(resume(e, NOW, 30).map((s) => s.key)).toContain('dormant')
    expect(resume(e, NOW, 365).map((s) => s.key)).not.toContain('dormant')
  })

  /**
   * The catalogues wrote `{jours}` where the signal hands `dayCount`, a leftover
   * of the move to English keys: the digest read « depuis {jours} jours ».
   * Interpolation leaves an unknown name as written, so only this sees it.
   */
  it('hands every parameter its message asks for', () => {
    const e: Entity[] = [
      project('p', { modified: day(-90) }),
      action('a', { due: day(-1) }),
      action('b', { due: day(2) }),
      meeting('r', { date: day(0) }),
    ]
    const signals = resume(e, NOW)
    expect(signals.map((s) => s.key)).toContain('dormant')
    for (const catalogue of [fr, en]) {
      for (const s of signals) {
        const asked = [...catalogue[`signal.${s.key}`].matchAll(/\{(\w+)\}/g)].map(
          (m) => m[1],
        )
        expect(
          asked.filter((name) => !(name in s.params)),
          s.key,
        ).toEqual([])
      }
    }
  })
})

describe('byDay', () => {
  const event = (start: string) => ({
    id: start,
    title: 'RDV',
    start,
    allDay: false,
    calendrier: 'Pro',
  })

  it('places every item on its day', () => {
    const e: Entity[] = [action('a', { due: day(1) }), meeting('r', { date: day(2) })]
    const j = byDay(e, [event(`${day(1)}T09:00:00`)], new Date(NOW), 3)
    expect(j[0].rows).toHaveLength(0)
    expect(j[1].rows.map((l) => l.entity.id)).toEqual(['a'])
    expect(j[1].events).toHaveLength(1)
    expect(j[2].rows.map((l) => l.entity.id)).toEqual(['r'])
  })

  it('drops actions with no due date: a grid has nowhere to put them', () => {
    const j = byDay([action('sans')], [], new Date(NOW), 3)
    expect(j.every((x) => x.rows.length === 0)).toBe(true)
  })

  it('drops closed actions', () => {
    const e: Entity[] = [action('faite', { status: 'fait', due: day(0) })]
    expect(byDay(e, [], new Date(NOW), 1)[0].rows).toEqual([])
  })

  it('always returns the number of days asked for', () => {
    expect(byDay([], [], new Date(NOW), 7)).toHaveLength(7)
  })

  it('ignores what falls outside the window', () => {
    const e: Entity[] = [action('loin', { due: day(30) })]
    const j = byDay(e, [], new Date(NOW), 7)
    expect(j.every((x) => x.rows.length === 0)).toBe(true)
  })
})

describe('mondayOf', () => {
  it('walks back to Monday, and does not move on a Monday', () => {
    // 2026-10-21 is a Wednesday.
    expect(isoDay(mondayOf(new Date('2026-10-21T14:00:00')))).toBe('2026-10-19')
    expect(isoDay(mondayOf(new Date('2026-10-19T00:00:00')))).toBe('2026-10-19')
  })

  it('treats Sunday as the end of the week, not the start', () => {
    expect(isoDay(mondayOf(new Date('2026-10-25T10:00:00')))).toBe('2026-10-19')
  })
})

describe('monthGrid', () => {
  it('starts on the Monday before the 1st and always spans six weeks', () => {
    const g = monthGrid(new Date('2026-10-15T12:00:00'))
    // 1 October 2026 is a Thursday: the grid starts on Monday 28 September.
    expect(isoDay(g.start)).toBe('2026-09-28')
    expect(g.dayCount).toBe(42)
  })

  it('covers a month starting on a Monday with no empty leading week', () => {
    const g = monthGrid(new Date('2026-06-10T12:00:00'))
    expect(isoDay(g.start)).toBe('2026-06-01')
  })
})

describe('the day’s summary, and waiting', () => {
  it('flags what is waiting, as information and not as an alert', () => {
    const vault: Entity[] = [
      project('p'),
      action('a1', { status: 'en-attente', attendDe: 'Marie' }),
      action('a2', { status: 'en-attente' }),
    ]
    const signal = resume(vault, NOW).find((s) => s.key === 'waiting')
    expect(signal).toMatchObject({ nombre: 2, gravite: 'information' })
  })
})
