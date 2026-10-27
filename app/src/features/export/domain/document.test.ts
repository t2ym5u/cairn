import { describe, expect, it } from 'vitest'
import { toEntity } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { build, fileName, summary } from './document'

const n = (id: string, front: string, corps = ''): Entity =>
  toEntity(id, `---\n${front}\n---\n${corps}`, '2026-01-01')

const LE_27 = new Date('2026-10-27T12:00:00Z')
const BASE = { titre: 'Export', locale: 'fr' as const, maintenant: LE_27 }

describe('build', () => {
  const notes = [
    n('a.md', 'type: action\ntitre: Relancer', 'du corps'),
    n('p.md', 'type: projet\ntitre: Refonte'),
    n('d.md', 'type: decision\ntitre: Markdown'),
  ]

  /**
   * The caller has already ordered them — a Gantt's rows, for instance.
   * Re-ordering here would silently override a deliberate choice.
   */
  it('honours the given order', () => {
    expect(build(notes, BASE).sections.map((s) => s.titre)).toEqual([
      'Relancer',
      'Refonte',
      'Markdown',
    ])
  })

  it('groups by type in the product’s order when asked to', () => {
    const s = build(notes, { ...BASE, groupBy: true }).sections
    expect(s.map((x) => x.titre)).toEqual([
      'projet',
      'Refonte',
      'action',
      'Relancer',
      'decision',
      'Markdown',
    ])
    expect(s[0].niveau).toBe(1)
    expect(s[1].niveau).toBe(2)
  })

  /**
   * A document handed to someone outlives the state of the vault that
   * produced it. A reader with no way of knowing when it was true will assume
   * it still is.
   */
  it('carries the date, and what it is drawn from', () => {
    const doc = build(notes, { ...BASE, selection: 'projet Refonte' })
    expect(doc.provenance).toContain('27 octobre 2026')
    expect(doc.provenance).toContain('projet Refonte')
  })

  it('follows the language for the date', () => {
    expect(build(notes, { ...BASE, locale: 'en' }).provenance).toContain('October')
  })

  it('takes the notes’ bodies along', () => {
    expect(build(notes, BASE).sections[0].corps).toBe('du corps')
  })
})

describe('summary', () => {
  it('does not exist under two notes: it would be noise', () => {
    const une = build([n('a.md', 'type: note\ntitre: Seule')], BASE)
    expect(summary(une)).toEqual([])
  })

  it('appears from two notes on', () => {
    const deux = build(
      [n('a.md', 'type: note\ntitre: Une'), n('b.md', 'type: note\ntitre: Deux')],
      BASE,
    )
    expect(summary(deux)).toHaveLength(2)
  })
})

describe('fileName', () => {
  it('survives any file system', () => {
    expect(fileName('Compte rendu — réunion du 12/03', 'pdf')).toBe(
      'compte-rendu-reunion-du-12-03.pdf',
    )
  })

  it('caps the length', () => {
    expect(fileName('a'.repeat(200), 'docx').length).toBeLessThanOrEqual(65)
  })

  it('never returns an empty name', () => {
    expect(fileName('???', 'pdf')).toBe('export.pdf')
  })
})
