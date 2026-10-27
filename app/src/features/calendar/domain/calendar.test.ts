import { describe, expect, it } from 'vitest'
import { parseIcs, needsRefresh } from './calendar'

const ics = (...rows: string[]) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//test//FR', ...rows, 'END:VCALENDAR'].join(
    '\r\n',
  )

const vevent = (...rows: string[]) => ['BEGIN:VEVENT', ...rows, 'END:VEVENT']

const DEPUIS = new Date('2026-10-01T00:00:00Z')
const JUSQU = new Date('2026-11-30T23:59:59Z')

describe('parseIcs', () => {
  it('reads a simple event', () => {
    const stream = ics(
      ...vevent(
        'UID:a@test',
        'SUMMARY:Point hebdo',
        'LOCATION:Salle 3',
        'DTSTART:20261021T090000Z',
        'DTEND:20261021T100000Z',
      ),
    )
    const [e] = parseIcs(stream, 'Pro', DEPUIS, JUSQU)
    expect(e.title).toBe('Point hebdo')
    expect(e.lieu).toBe('Salle 3')
    expect(e.calendrier).toBe('Pro')
    expect(e.allDay).toBe(false)
  })

  it('recognises an all-day event', () => {
    const stream = ics(
      ...vevent('UID:b@test', 'SUMMARY:Congé', 'DTSTART;VALUE=DATE:20261023'),
    )
    const [e] = parseIcs(stream, 'Perso', DEPUIS, JUSQU)
    expect(e.allDay).toBe(true)
    expect(e.start).toBe('2026-10-23')
  })

  it('expands a recurrence over the window, and only it', () => {
    const stream = ics(
      ...vevent(
        'UID:c@test',
        'SUMMARY:Weekly',
        'DTSTART:20261005T100000Z',
        'DTEND:20261005T103000Z',
        'RRULE:FREQ=WEEKLY',
      ),
    )
    const e = parseIcs(stream, 'Pro', DEPUIS, new Date('2026-10-31T23:59:59Z'))
    // 5, 12, 19 and 26 October: four Mondays, not an endless series.
    expect(e).toHaveLength(4)
    expect(e.every((x) => x.title === 'Weekly')).toBe(true)
  })

  it('drops what falls outside the window', () => {
    const stream = ics(
      ...vevent('UID:d@test', 'SUMMARY:Vieux', 'DTSTART:20250101T090000Z'),
      ...vevent('UID:e@test', 'SUMMARY:Dans la fenêtre', 'DTSTART:20261022T090000Z'),
    )
    expect(parseIcs(stream, 'Pro', DEPUIS, JUSQU).map((x) => x.title)).toEqual([
      'Dans la fenêtre',
    ])
  })

  it('gives every occurrence a distinct id', () => {
    const stream = ics(
      ...vevent(
        'UID:f@test',
        'SUMMARY:Weekly',
        'DTSTART:20261005T100000Z',
        'RRULE:FREQ=WEEKLY',
      ),
    )
    const ids = parseIcs(stream, 'Pro', DEPUIS, new Date('2026-10-31T00:00:00Z')).map(
      (e) => e.id,
    )
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('stands in for a missing title rather than returning an empty string', () => {
    const stream = ics(...vevent('UID:g@test', 'DTSTART:20261022T090000Z'))
    expect(parseIcs(stream, 'Pro', DEPUIS, JUSQU)[0].title).toBe('(sans titre)')
  })

  it('returns an empty list for a calendar with no event', () => {
    expect(parseIcs(ics(), 'Vide', DEPUIS, JUSQU)).toEqual([])
  })
})

describe('needsRefresh', () => {
  const T = 1_700_000_000_000

  it('refreshes when nothing has been loaded yet', () => {
    expect(needsRefresh(null, T, 15)).toBe(true)
  })

  it('waits out the delay before asking again', () => {
    expect(needsRefresh(T, T + 14 * 60_000, 15)).toBe(false)
    expect(needsRefresh(T, T + 15 * 60_000, 15)).toBe(true)
  })

  it('at zero, never refreshes by itself', () => {
    expect(needsRefresh(null, T, 0)).toBe(false)
    expect(needsRefresh(T, T + 10 ** 9, 0)).toBe(false)
  })
})
