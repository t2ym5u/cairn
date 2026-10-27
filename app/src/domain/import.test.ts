import { describe, expect, it } from 'vitest'
import { startingLimit, propose, survey, type RawNote } from './import'

const n = (id: string, content: string): RawNote => ({ id, content })

describe('survey', () => {
  const vault = [
    n('projets/refonte.md', '---\ntags: [dev]\n---\n- [ ] une tâche\n'),
    n('projets/socle.md', '# Socle\n\ndu texte #veille\n'),
    n('notes/idee.md', '---\ntype: note\ntags: [veille]\n---\n'),
    n('racine.md', 'sans dossier\n'),
  ]

  it('counts what is there, changing nothing', () => {
    const r = survey(vault)
    expect(r.total).toBe(4)
    expect(r.already).toBe(1)
    expect(r.withTasks).toBe(1)
  })

  it('orders folders from largest to smallest', () => {
    expect(survey(vault).folders).toEqual([
      { name: 'projets', notes: 2 },
      { name: 'notes', notes: 1 },
    ])
  })

  it('picks up frontmatter tags as well as body ones', () => {
    expect(survey(vault).tags).toEqual([
      { tag: 'veille', nombre: 2 },
      { tag: 'dev', nombre: 1 },
    ])
  })

  it('does not count a tag repeated in one note twice', () => {
    expect(survey([n('a.md', '#veille et encore #veille')]).tags).toEqual([
      { tag: 'veille', nombre: 1 },
    ])
  })

  /** An already ticked box announces no work to do. */
  it('counts as « with tasks » only what is still to do', () => {
    expect(survey([n('a.md', '- [x] fini\n')]).withTasks).toBe(0)
  })
})

describe('propose', () => {
  it('proposes a project for what lives in a projects folder', () => {
    const p = propose([n('projets/refonte.md', 'du texte')])
    expect(p).toEqual([
      { id: 'projets/refonte.md', type: 'projet', pattern: 'import.pattern.folder' },
    ])
  })

  it('proposes a meeting for a minutes folder, or a dated name', () => {
    expect(propose([n('reunions/a.md', 'x')])[0].type).toBe('reunion')
    expect(propose([n('divers/2026-03-10-point.md', 'x')])[0].type).toBe('reunion')
  })

  it('proposes a project from a task count, and says which', () => {
    const content = '- [ ] une\n- [ ] deux\n- [x] trois\n'
    expect(propose([n('notes/plan.md', content)])).toEqual([
      { id: 'notes/plan.md', type: 'projet', pattern: 'import.pattern.tasks', nombre: 3 },
    ])
  })

  it('proposes nothing below the threshold', () => {
    expect(propose([n('notes/plan.md', '- [ ] une\n- [ ] deux\n')])).toEqual([])
  })

  /** An already typed note has been settled: we do not go back on it. */
  it('leaves alone what already carries a type', () => {
    expect(propose([n('projets/refonte.md', '---\ntype: note\n---\ndu texte')])).toEqual(
      [],
    )
  })

  it('proposes nothing for an ordinary note', () => {
    expect(propose([n('notes/idee.md', 'une idée')])).toEqual([])
  })
})

describe('startingLimit', () => {
  /**
   * A vault arriving with forty candidates would be refused forty times over
   * before anything could be done. The limit is a discipline to take up, not
   * a punishment for the past.
   */
  it('never drops below the recommendation', () => {
    expect(startingLimit(0)).toBe(5)
    expect(startingLimit(3)).toBe(5)
  })

  it('starts from what is there when that is more', () => {
    expect(startingLimit(23)).toBe(23)
  })

  it('stays within what the setting accepts', () => {
    expect(startingLimit(900)).toBe(50)
  })
})
