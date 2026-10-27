import { describe, expect, it } from 'vitest'
import { formatField } from './display'

describe('formatField', () => {
  it('never produces « [object Object] »', () => {
    // The original bug: milestones is an array of objects, and Array.join()
    // rendait « [object Object], [object Object] ».
    const milestones = [
      { title: 'Couche de ports', reached: true },
      { title: 'Lecture du coffre', reached: false },
    ]
    const rows = formatField(milestones)
    expect(rows).toEqual([
      { text: 'Couche de ports', reached: true },
      { text: 'Lecture du coffre', reached: false },
    ])
    expect(JSON.stringify(rows)).not.toContain('object Object')
  })

  it('exposes a milestone’s side fields', () => {
    const jalon = [{ title: 'Recette', due: '2026-12-01', reached: false }]

    // With no translator the key passes through as it stands: the domain knows
    // no language, and that is what keeps it testable without a catalogue.
    expect(formatField(jalon)[0].text).toBe('Recette · field.due 2026-12-01')

    // With a translator, no code field name reaches the interface.
    const t = (c: string) => ({ 'field.due': 'échéance' })[c] ?? c
    expect(formatField(jalon, t)[0].text).toBe('Recette · échéance 2026-12-01')
  })

  it('joins arrays of simple values onto one line', () => {
    expect(formatField(['outil', 'perso'])).toEqual([{ text: 'outil, perso' }])
  })

  it('renders an empty array as no row at all', () => {
    expect(formatField([])).toEqual([])
  })

  it('translates booleans', () => {
    expect(formatField(true)).toEqual([{ text: 'oui' }])
  })

  it('flattens a simple object', () => {
    expect(formatField({ champ: 'cree', valeur: '2026-01-01' })[0].text).toBe(
      'champ cree · valeur 2026-01-01',
    )
  })
})
