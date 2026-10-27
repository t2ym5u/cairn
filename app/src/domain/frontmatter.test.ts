/**
 * The boundary with the disk, and the promise it carries.
 *
 * A vault is opened, not adopted (ADR-0001). The fields Cairn understands are
 * its business; everything else in a note's frontmatter belongs to whoever
 * wrote it, and must come back out untouched. Writing a note from its typed
 * fields alone used to drop the rest on the first save — a silent migration.
 */
import { describe, expect, it } from 'vitest'
import { toEntity, toFile, split } from './frontmatter'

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

  it('carries nothing when the note has only known fields', () => {
    expect(read('---\ntype: note\ntitre: T\n---\n').extra).toBeUndefined()
  })
})
