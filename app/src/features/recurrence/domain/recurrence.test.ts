import { describe, expect, it } from 'vitest'
import { isCadence, next, respawn } from './recurrence'

describe('next', () => {
  it('shifts by the right number of days', () => {
    expect(next('2026-03-10', 'quotidien')).toBe('2026-03-11')
    expect(next('2026-03-10', 'hebdomadaire')).toBe('2026-03-17')
    expect(next('2026-03-10', 'bimensuel')).toBe('2026-03-24')
  })

  it('shifts by months, not by thirty days', () => {
    expect(next('2026-01-15', 'mensuel')).toBe('2026-02-15')
    expect(next('2026-01-15', 'trimestriel')).toBe('2026-04-15')
    expect(next('2026-01-15', 'annuel')).toBe('2027-01-15')
  })

  /**
   * The 31st followed by a 30-day month would spill into the month after: a
   * monthly action on the 31st would skip February and come back on 3 March.
   */
  it('stays within the month when the day does not exist in it', () => {
    expect(next('2026-01-31', 'mensuel')).toBe('2026-02-28')
    expect(next('2026-03-31', 'mensuel')).toBe('2026-04-30')
  })

  it('finds its day again after a shorter month', () => {
    // February then March: we start again from the 28th, not the 31st — the series settles.
    expect(next(next('2026-01-31', 'mensuel'), 'mensuel')).toBe('2026-03-28')
  })

  /**
   * Calendar arithmetic, never milliseconds: a week is not always
   * 7 × 86,400,000 ms. 25 October 2026 is a European daylight-saving change.
   */
  it('crosses a daylight-saving change without drifting', () => {
    expect(next('2026-10-24', 'hebdomadaire')).toBe('2026-10-31')
  })

  it('crosses a leap year', () => {
    expect(next('2028-02-29', 'annuel')).toBe('2029-02-28')
  })

  it('leaves an unreadable date alone rather than inventing one', () => {
    expect(next('pas une date', 'mensuel')).toBe('pas une date')
  })
})

describe('isCadence', () => {
  it('recognises the shipped cadences and nothing else', () => {
    expect(isCadence('hebdomadaire')).toBe(true)
    expect(isCadence('all les lunes')).toBe(false)
    expect(isCadence(undefined)).toBe(false)
  })
})

describe('respawn', () => {
  it('puts a done action back at its next due date, and back to do', () => {
    expect(
      respawn({ status: 'fait', due: '2026-03-10', recurrence: 'hebdomadaire' }),
    ).toEqual({ due: '2026-03-17', status: 'a-faire' })
  })

  it('shifts a meeting on its date, without touching its status', () => {
    expect(
      respawn({ status: 'fait', date: '2026-03-10', recurrence: 'mensuel' }),
    ).toEqual({ date: '2026-04-10', status: 'fait' })
  })

  it('does not respawn what is not settled', () => {
    expect(
      respawn({ status: 'a-faire', due: '2026-03-10', recurrence: 'hebdomadaire' }),
    ).toBeNull()
  })

  it('does not respawn what is not recurring', () => {
    expect(respawn({ status: 'fait', due: '2026-03-10' })).toBeNull()
    expect(
      respawn({ status: 'fait', due: '2026-03-10', recurrence: 'parfois' }),
    ).toBeNull()
  })

  /** With no anchor date, « next time » means nothing. */
  it('does not respawn with no date', () => {
    expect(respawn({ status: 'fait', recurrence: 'hebdomadaire' })).toBeNull()
  })

  it('accepts a different list of settled statuses', () => {
    expect(
      respawn({ status: 'clos', due: '2026-03-10', recurrence: 'quotidien' }, ['clos']),
    ).toEqual({ due: '2026-03-11', status: 'a-faire' })
  })
})
