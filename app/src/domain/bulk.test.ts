import { describe, expect, it } from 'vitest'
import { plan, revert, fieldValue } from './bulk'
import { toEntity } from './frontmatter'
import type { Entity } from './types'

const note = (id: string, fm: string): Entity =>
  toEntity(id, `---\n${fm}\n---\n`, '2026-10-29')

const action = note('actions/a.md', 'type: action\ntitre: A')
const attached = note('actions/b.md', 'type: action\ntitre: B\nprojet: projets/old.md')
const free = note('notes/n.md', 'type: note\ntitre: N')
const person = note('personnes/p.md', 'type: personne\ntitre: P')
const meeting = note(
  'reunions/r.md',
  'type: reunion\ntitre: R\nprojets:\n  - projets/x.md',
)

describe('attaching a selection to a subject', () => {
  const p = plan([action, attached, free, person, meeting], 'project', 'projets/ors.md')

  it('sets it on what carries one, over what was there', () => {
    expect(p.written.map((e) => e.id)).toEqual([
      'actions/a.md',
      'actions/b.md',
      'notes/n.md',
      'reunions/r.md',
    ])
    expect(p.written.every((e) => fieldValue(e, 'project') !== null)).toBe(true)
  })

  it('adds to a meeting rather than replacing its subjects', () => {
    const r = p.written.find((e) => e.id === 'reunions/r.md')!
    expect(fieldValue(r, 'project')).toEqual(['projets/x.md', 'projets/ors.md'])
  })

  it('skips a person, and says so', () => {
    expect(p.skipped.map((e) => e.id)).toEqual(['personnes/p.md'])
  })

  it('keeps what was there, for an undo', () => {
    expect(p.changes.find((c) => c.id === 'actions/b.md')).toEqual({
      id: 'actions/b.md',
      before: 'projets/old.md',
      after: 'projets/ors.md',
    })
    expect(p.changes.find((c) => c.id === 'actions/a.md')?.before).toBeNull()
  })

  it('writes nothing to a note that already held it', () => {
    const again = plan(p.written, 'project', 'projets/ors.md')
    expect(again.written).toEqual([])
    expect(again.unchanged).toHaveLength(4)
  })
})

describe('a template', () => {
  it('is never attached, nor dated', () => {
    // Its frontmatter is copied into every note made from it.
    const mould = note('_modeles/cr.md', 'type: action\ntitre: Compte rendu')
    expect(plan([mould], 'project', 'projets/ors.md').skipped).toEqual([mould])
    expect(plan([mould], 'due', '2026-11-15').skipped).toEqual([mould])
  })
})

describe('detaching', () => {
  it('takes the field off, and empties a meeting', () => {
    const p = plan([attached, meeting], 'project', '')
    expect(p.written.map((e) => fieldValue(e, 'project'))).toEqual([null, []])
  })
})

describe('giving a due date', () => {
  const subject = note('projets/s.md', 'type: projet\ntitre: S')

  it('exists on actions and subjects only', () => {
    const p = plan([action, subject, free, meeting], 'due', '2026-11-15')
    expect(p.written.map((e) => e.id)).toEqual(['actions/a.md', 'projets/s.md'])
    expect(p.skipped.map((e) => e.id)).toEqual(['notes/n.md', 'reunions/r.md'])
    expect(p.written.map((e) => fieldValue(e, 'due'))).toEqual([
      '2026-11-15',
      '2026-11-15',
    ])
  })
})

describe('revert', () => {
  const p = plan([attached, meeting], 'project', 'projets/ors.md')
  const [a, r] = p.written

  it('puts back what was there', () => {
    expect(fieldValue(revert(a, 'project', p.changes[0])!, 'project')).toBe(
      'projets/old.md',
    )
    expect(fieldValue(revert(r, 'project', p.changes[1])!, 'project')).toEqual([
      'projets/x.md',
    ])
  })

  it('leaves a note edited since alone', () => {
    const edited = { ...a, project: 'projets/autre.md' } as Entity
    expect(revert(edited, 'project', p.changes[0])).toBeNull()
  })
})
