import { describe, expect, it } from 'vitest'
import { isCadence, next, respawn } from './recurrence'

describe('next', () => {
  it('décale du bon nombre de jours', () => {
    expect(next('2026-03-10', 'quotidien')).toBe('2026-03-11')
    expect(next('2026-03-10', 'hebdomadaire')).toBe('2026-03-17')
    expect(next('2026-03-10', 'bimensuel')).toBe('2026-03-24')
  })

  it('décale des mois, pas trente jours', () => {
    expect(next('2026-01-15', 'mensuel')).toBe('2026-02-15')
    expect(next('2026-01-15', 'trimestriel')).toBe('2026-04-15')
    expect(next('2026-01-15', 'annuel')).toBe('2027-01-15')
  })

  /**
   * Le 31 suivi d'un mois de 30 jours déborderait sur le mois d'après : une
   * action mensuelle du 31 sauterait février et reviendrait le 3 mars.
   */
  it('reste dans le mois quand le jour n’y existe pas', () => {
    expect(next('2026-01-31', 'mensuel')).toBe('2026-02-28')
    expect(next('2026-03-31', 'mensuel')).toBe('2026-04-30')
  })

  it('retrouve son jour après un mois plus court', () => {
    // Février puis mars : on repart du 28, pas du 31 — la série se stabilise.
    expect(next(next('2026-01-31', 'mensuel'), 'mensuel')).toBe('2026-03-28')
  })

  /**
   * Arithmétique de calendrier, jamais de millisecondes : une semaine ne fait
   * pas toujours 7 × 86 400 000 ms. Le 25 octobre 2026 est un changement
   * d'heure européen.
   */
  it('traverse un changement d’heure sans décaler', () => {
    expect(next('2026-10-24', 'hebdomadaire')).toBe('2026-10-31')
  })

  it('traverse une année bissextile', () => {
    expect(next('2028-02-29', 'annuel')).toBe('2029-02-28')
  })

  it('laisse une date illisible intacte plutôt que d’inventer', () => {
    expect(next('pas une date', 'mensuel')).toBe('pas une date')
  })
})

describe('isCadence', () => {
  it('reconnaît les cadences livrées et rien d’autre', () => {
    expect(isCadence('hebdomadaire')).toBe(true)
    expect(isCadence('toutes les lunes')).toBe(false)
    expect(isCadence(undefined)).toBe(false)
  })
})

describe('respawn', () => {
  it('repose une action faite à sa next échéance, et la remet à faire', () => {
    expect(
      respawn({ status: 'fait', due: '2026-03-10', recurrence: 'hebdomadaire' }),
    ).toEqual({ due: '2026-03-17', status: 'a-faire' })
  })

  it('décale une réunion sur sa date, sans toucher à son statut', () => {
    expect(
      respawn({ status: 'fait', date: '2026-03-10', recurrence: 'mensuel' }),
    ).toEqual({ date: '2026-04-10', status: 'fait' })
  })

  it('ne relance pas ce qui n’est pas réglé', () => {
    expect(
      respawn({ status: 'a-faire', due: '2026-03-10', recurrence: 'hebdomadaire' }),
    ).toBeNull()
  })

  it('ne relance pas ce qui n’est pas récurrent', () => {
    expect(respawn({ status: 'fait', due: '2026-03-10' })).toBeNull()
    expect(
      respawn({ status: 'fait', due: '2026-03-10', recurrence: 'parfois' }),
    ).toBeNull()
  })

  /** Sans date d'ancrage, « la next fois » ne veut rien dire. */
  it('ne relance pas sans date', () => {
    expect(respawn({ status: 'fait', recurrence: 'hebdomadaire' })).toBeNull()
  })

  it('accepte une autre liste de statuts réglés', () => {
    expect(
      respawn({ status: 'clos', due: '2026-03-10', recurrence: 'quotidien' }, ['clos']),
    ).toEqual({ due: '2026-03-11', status: 'a-faire' })
  })
})
