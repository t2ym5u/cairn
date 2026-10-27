import { describe, expect, it } from 'vitest'
import { analyserIcs, doitRafraichir } from './calendar'

const ics = (...rows: string[]) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//test//FR', ...rows, 'END:VCALENDAR'].join(
    '\r\n',
  )

const vevent = (...rows: string[]) => ['BEGIN:VEVENT', ...rows, 'END:VEVENT']

const DEPUIS = new Date('2026-10-01T00:00:00Z')
const JUSQU = new Date('2026-11-30T23:59:59Z')

describe('analyserIcs', () => {
  it('lit un événement simple', () => {
    const flux = ics(
      ...vevent(
        'UID:a@test',
        'SUMMARY:Point hebdo',
        'LOCATION:Salle 3',
        'DTSTART:20261021T090000Z',
        'DTEND:20261021T100000Z',
      ),
    )
    const [e] = analyserIcs(flux, 'Pro', DEPUIS, JUSQU)
    expect(e.title).toBe('Point hebdo')
    expect(e.lieu).toBe('Salle 3')
    expect(e.calendrier).toBe('Pro')
    expect(e.journeeEntiere).toBe(false)
  })

  it('reconnaît une journée entière', () => {
    const flux = ics(
      ...vevent('UID:b@test', 'SUMMARY:Congé', 'DTSTART;VALUE=DATE:20261023'),
    )
    const [e] = analyserIcs(flux, 'Perso', DEPUIS, JUSQU)
    expect(e.journeeEntiere).toBe(true)
    expect(e.start).toBe('2026-10-23')
  })

  it('développe une récurrence sur la fenêtre, et seulement elle', () => {
    const flux = ics(
      ...vevent(
        'UID:c@test',
        'SUMMARY:Hebdo',
        'DTSTART:20261005T100000Z',
        'DTEND:20261005T103000Z',
        'RRULE:FREQ=WEEKLY',
      ),
    )
    const e = analyserIcs(flux, 'Pro', DEPUIS, new Date('2026-10-31T23:59:59Z'))
    // 5, 12, 19 and 26 October: four Mondays, not an endless series.
    expect(e).toHaveLength(4)
    expect(e.every((x) => x.title === 'Hebdo')).toBe(true)
  })

  it('écarte ce qui tombe hors de la fenêtre', () => {
    const flux = ics(
      ...vevent('UID:d@test', 'SUMMARY:Vieux', 'DTSTART:20250101T090000Z'),
      ...vevent('UID:e@test', 'SUMMARY:Dans la fenêtre', 'DTSTART:20261022T090000Z'),
    )
    expect(analyserIcs(flux, 'Pro', DEPUIS, JUSQU).map((x) => x.title)).toEqual([
      'Dans la fenêtre',
    ])
  })

  it('donne un identifiant distinct à chaque occurrence', () => {
    const flux = ics(
      ...vevent(
        'UID:f@test',
        'SUMMARY:Hebdo',
        'DTSTART:20261005T100000Z',
        'RRULE:FREQ=WEEKLY',
      ),
    )
    const ids = analyserIcs(flux, 'Pro', DEPUIS, new Date('2026-10-31T00:00:00Z')).map(
      (e) => e.id,
    )
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('remplace un titre manquant plutôt que de rendre une chaîne vide', () => {
    const flux = ics(...vevent('UID:g@test', 'DTSTART:20261022T090000Z'))
    expect(analyserIcs(flux, 'Pro', DEPUIS, JUSQU)[0].title).toBe('(sans titre)')
  })

  it('rend une liste vide sur un calendrier sans événement', () => {
    expect(analyserIcs(ics(), 'Vide', DEPUIS, JUSQU)).toEqual([])
  })
})

describe('doitRafraichir', () => {
  const T = 1_700_000_000_000

  it('rafraîchit si rien n’a encore été chargé', () => {
    expect(doitRafraichir(null, T, 15)).toBe(true)
  })

  it('attend le délai avant de redemander', () => {
    expect(doitRafraichir(T, T + 14 * 60_000, 15)).toBe(false)
    expect(doitRafraichir(T, T + 15 * 60_000, 15)).toBe(true)
  })

  it('à zéro, ne rafraîchit jamais tout seul', () => {
    expect(doitRafraichir(null, T, 0)).toBe(false)
    expect(doitRafraichir(T, T + 10 ** 9, 0)).toBe(false)
  })
})
