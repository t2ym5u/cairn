import { describe, expect, it } from 'vitest'
import { windowFrom, gantt } from './gantt'
import type { Action, Entity, Project } from './types'

const FENETRE = new Date('2026-10-05T00:00:00') // a Monday
const NB = 28

const base = (id: string) => ({
  id,
  title: id,
  created: '2026-01-01',
  modified: '2026-01-01',
  content: '',
  links: [],
  tags: [],
})
const project = (id: string, p: Partial<Project> = {}): Project => ({
  ...base(id),
  type: 'projet',
  status: 'actif',
  milestones: [],
  ...p,
})
const action = (id: string, p: Partial<Action> = {}): Action => ({
  ...base(id),
  type: 'action',
  status: 'a-faire',
  origin: 'manuel',
  ...p,
})

const row = (g: ReturnType<typeof gantt>, id: string) =>
  g.rows.find((l) => l.entity.id === id)

describe('gantt', () => {
  it('places a bar on its bounds', () => {
    const e: Entity[] = [project('p', { start: '2026-10-05', due: '2026-10-09' })]
    expect(row(gantt(e, FENETRE, NB), 'p')).toMatchObject({
      debutIndex: 0,
      finIndex: 4,
      deborde: { before: false, after: false },
    })
  })

  it('clips and flags what overflows the window', () => {
    // Without the clipping the bar would spill out of the grid; without the
    // marker one would think the project starts on the first day shown.
    const e: Entity[] = [project('p', { start: '2026-09-01', due: '2026-12-01' })]
    expect(row(gantt(e, FENETRE, NB), 'p')).toMatchObject({
      debutIndex: 0,
      finIndex: NB - 1,
      deborde: { before: true, after: true },
    })
  })

  it("returns a milestone rather than a bar when the start is missing", () => {
    const e: Entity[] = [project('p', { due: '2026-10-09' })]
    expect(row(gantt(e, FENETRE, NB), 'p')).toMatchObject({
      debutIndex: null,
      finIndex: 4,
    })
  })

  it("drops a project with no date at all: it has nothing to say on an axis", () => {
    expect(gantt([project('p')], FENETRE, NB).rows).toEqual([])
  })

  it('drops what falls entirely outside the window', () => {
    const e: Entity[] = [
      project('avant', { start: '2026-01-01', due: '2026-02-01' }),
      project('apres', { start: '2027-01-01', due: '2027-02-01' }),
    ]
    expect(gantt(e, FENETRE, NB).rows).toEqual([])
  })

  it('range les actions sous leur projet', () => {
    const e: Entity[] = [
      project('p', { start: '2026-10-05', due: '2026-10-20' }),
      action('a', { project: 'p', start: '2026-10-06', due: '2026-10-08' }),
    ]
    const g = gantt(e, FENETRE, NB)
    expect(g.rows.map((l) => [l.entity.id, l.level])).toEqual([
      ['p', 0],
      ['a', 1],
    ])
  })

  it("keeps a dated action even when its project cannot be placed", () => {
    const e: Entity[] = [project('p'), action('a', { project: 'p', due: '2026-10-08' })]
    expect(gantt(e, FENETRE, NB).rows.map((l) => l.entity.id)).toEqual(['a'])
  })

  it('places actions with no project at the end', () => {
    const e: Entity[] = [
      project('p', { start: '2026-10-05', due: '2026-10-20' }),
      action('orpheline', { due: '2026-10-07' }),
      action('a', { project: 'p', due: '2026-10-08' }),
    ]
    expect(gantt(e, FENETRE, NB).rows.map((l) => l.entity.id)).toEqual([
      'p',
      'a',
      'orpheline',
    ])
  })

  it('masque les projets clos sauf demande expresse', () => {
    const e: Entity[] = [
      project('p', { status: 'termine', start: '2026-10-05', due: '2026-10-09' }),
    ]
    expect(gantt(e, FENETRE, NB).rows).toEqual([])
    expect(gantt(e, FENETRE, NB, { tout: true }).rows).toHaveLength(1)
  })

  it('places the milestones and drops those outside the window', () => {
    const e: Entity[] = [
      project('p', {
        start: '2026-10-05',
        due: '2026-10-20',
        milestones: [
          { title: 'dedans', due: '2026-10-08', reached: true },
          { title: 'dehors', due: '2027-01-01', reached: false },
          { title: 'sans date', reached: false },
        ],
      }),
    ]
    expect(row(gantt(e, FENETRE, NB), 'p')!.milestones).toEqual([
      { title: 'dedans', index: 3, reached: true },
    ])
  })

  it("rapporte l'avancement du projet", () => {
    const e: Entity[] = [
      project('p', { start: '2026-10-05', due: '2026-10-20' }),
      action('a1', { project: 'p', status: 'fait', due: '2026-10-06' }),
      action('a2', { project: 'p', due: '2026-10-07' }),
    ]
    expect(row(gantt(e, FENETRE, NB), 'p')!.avancement).toBe(0.5)
  })

  it("gives a one-day entity a bar at least one day wide", () => {
    const e: Entity[] = [project('p', { start: '2026-10-07', due: '2026-10-07' })]
    const l = row(gantt(e, FENETRE, NB), 'p')!
    expect(l.finIndex - (l.debutIndex ?? 0)).toBe(0)
  })
})

describe('windowFrom', () => {
  it('starts two weeks before the current Monday', () => {
    const f = windowFrom(new Date('2026-10-21T12:00:00'), 8)
    // Lundi 19 octobre, moins 14 jours.
    expect(f.start.getDate()).toBe(5)
    expect(f.dayCount).toBe(56)
  })
})
