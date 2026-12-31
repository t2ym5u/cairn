/**
 * The boundary with the disk, and the promise it carries.
 *
 * A vault is opened, not adopted (ADR-0001). The fields Cairn understands are
 * its business; everything else in a note's frontmatter belongs to whoever
 * wrote it, and must come back out untouched. Writing a note from its typed
 * fields alone used to drop the rest on the first save — a silent migration.
 */
import { describe, expect, it } from 'vitest'
import { carriesDates, toEntity, toFile, split } from './frontmatter'

const read = (raw: string) => toEntity('notes/n.md', raw, '2026-10-27')
const keys = (raw: string) => Object.keys(split(raw).data)

describe('a note Cairn did not write', () => {
  const raw = `---
type: projet
titre: Déphasages Woop
statut: actif
composant: rdo
priorite: haute
ticket: Woop 17151
---
Le corps.
`

  it('keeps the keys it knows nothing about', () => {
    const e = read(raw)
    expect(e.extra).toEqual({ composant: 'rdo', priorite: 'haute', ticket: 'Woop 17151' })
  })

  it('gives them back on write, in their own spelling', () => {
    expect(keys(toFile(read(raw)))).toEqual(
      expect.arrayContaining(['composant', 'priorite', 'ticket']),
    )
  })

  it('does not take a field it owns for an unknown one', () => {
    // `titre` is read into `title`; re-emitting it from `extra` as well would
    // write the key twice, and the stale copy would win on the next read.
    const e = read(raw)
    expect(e.extra).not.toHaveProperty('titre')
    expect(e.extra).not.toHaveProperty('statut')
    expect(split(toFile({ ...e, title: 'Renommé' })).data.titre).toBe('Renommé')
  })

  it('keeps a key its author left empty', () => {
    // `attente_de:` with nothing after it reads as null. It is still a key
    // someone typed, and dropping it would quietly edit their note.
    const e = read('---\ntype: action\nattente_de:\n---\n')
    expect(e.extra).toEqual({ attente_de: null })
    expect(keys(toFile(e))).toContain('attente_de')
  })

  it('keeps a field it owns but could not read', () => {
    // `variables` is ours, but not as a list. Counting it known by its name
    // left the typed side empty and the value with nowhere to go: the first
    // save erased it.
    const e = read('---\ntype: note\nvariables:\n  - a\n  - b\n---\n')
    expect(e.variables).toBeUndefined()
    expect(split(toFile(e)).data.variables).toEqual(['a', 'b'])
  })

  it('carries nothing when the note has only known fields', () => {
    expect(read('---\ntype: note\ntitre: T\n---\n').extra).toBeUndefined()
  })
})

describe('carriesDates', () => {
  it('sees the dates the note states', () => {
    expect(carriesDates('---\ntype: note\ncree: 2024-01-01\n---\n')).toBe(true)
    expect(carriesDates('---\ntype: note\nmodifie: 2024-01-01\n---\n')).toBe(true)
  })

  it('does not see any in a note converted from Obsidian', () => {
    expect(carriesDates('---\ntype: note\ntitre: Thanos\n---\n# Thanos\n')).toBe(false)
    expect(carriesDates('# Sans frontmatter\n')).toBe(false)
  })

  /** The body is not the frontmatter: a line of prose must not pass for one. */
  it('reads the frontmatter only', () => {
    expect(carriesDates('---\ntype: note\n---\ncree: a la main\n')).toBe(false)
  })
})

describe('les dates de repli', () => {
  it('takes the two it is given, which are different facts', () => {
    const e = toEntity('notes/x.md', '---\ntype: note\n---\n', {
      created: '2024-03-01',
      modified: '2025-06-15',
    })
    expect(e.created).toBe('2024-03-01')
    expect(e.modified).toBe('2025-06-15')
  })

  it('accepts one instant for both, for a note being born', () => {
    const e = toEntity('notes/x.md', '---\ntype: note\n---\n', '2026-10-28')
    expect(e.created).toBe('2026-10-28')
    expect(e.modified).toBe('2026-10-28')
  })

  it('never overrides what the note states', () => {
    const e = toEntity('notes/x.md', '---\ntype: note\ncree: 2020-01-01\n---\n', {
      created: '2024-03-01',
      modified: '2025-06-15',
    })
    expect(e.created).toBe('2020-01-01')
  })
})

describe('requestedBy', () => {
  it('is written `demandePar`, in French like the rest of the format, and read back', () => {
    const raw = `---\ntype: action\ntitre: Relancer\nstatut: a-faire\ndemandePar: Équipe data\n---\n`
    const e = toEntity('actions/relancer.md', raw, '2026-12-31')
    expect((e as { requestedBy?: string }).requestedBy).toBe('Équipe data')
    const out = toFile(e)
    expect(out).toContain('demandePar: Équipe data')
    expect(out).not.toContain('requestedBy')
  })
})

describe('doneWhen', () => {
  it('is written `critereDeFin`, and read back', () => {
    const raw = `---\ntype: projet\ntitre: Refonte\nstatut: actif\ncritereDeFin: Mise en production\n---\n`
    const e = toEntity('projets/refonte.md', raw, '2026-12-31')
    expect((e as { doneWhen?: string }).doneWhen).toBe('Mise en production')
    expect(toFile(e)).toContain('critereDeFin: Mise en production')
  })
})
