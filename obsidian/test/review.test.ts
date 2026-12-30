import { describe, expect, it } from 'vitest'
import { type Entity, newEntity, reviewFr } from '../src/core'
import { answers, inDays } from '../src/review'
import { makeTranslator } from '../src/i18n'
import { summaryLines } from '../src/signals'

describe('answers', () => {
  const monday = new Date('2026-11-02T10:00:00')

  it('dates an undated action today, in a week, or drops it', () => {
    expect(answers('sansEcheance', monday).map((a) => a.patch)).toEqual([
      { due: '2026-11-02' },
      { due: '2026-11-09' },
      { status: 'annule' },
    ])
  })

  it('crosses a month end in calendar days', () => {
    expect(inDays(7, new Date('2026-10-28T23:30:00'))).toBe('2026-11-04')
  })

  it('offers only labels the catalogue knows', () => {
    const steps = [
      'inbox',
      'orphans',
      'sansEcheance',
      'attente',
      'dormants',
      'tropDeProjets',
    ] as const
    for (const s of steps)
      for (const a of answers(s)) expect(reviewFr[a.label], a.label).toBeDefined()
  })
})

describe('review signal', () => {
  const t = makeTranslator()
  const entities: Entity[] = [newEntity('note', 'x', [])]
  const now = Date.parse('2026-11-02T12:00:00')

  it('asks for a first review', () => {
    expect(summaryLines(entities, 5, t, { last: '', cadence: 7 }, now)[0]).toEqual({
      text: 'Aucune revue encore faite',
      alert: true,
    })
  })

  it('says how long ago the last one was, once due', () => {
    const [line] = summaryLines(entities, 5, t, { last: '2026-10-24', cadence: 7 }, now)
    expect(line.text).toBe('Dernière revue il y a 9 jours')
  })

  it('stays quiet within the cadence', () => {
    const lines = summaryLines(entities, 5, t, { last: '2026-10-30', cadence: 7 }, now)
    expect(lines.some((l) => l.text.includes('revue'))).toBe(false)
  })
})
