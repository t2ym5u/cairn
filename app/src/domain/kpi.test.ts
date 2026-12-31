import { describe, expect, it } from 'vitest'
import {
  actionableActions,
  overdueActions,
  actionsWithoutDue,
  progressByProject,
  enAttente,
  byRequester,
  orphanNotes,
  dormantProjects,
  board,
} from './kpi'
import type { Action, Entity, Note, Project } from './types'

const NOW = Date.parse('2026-10-21T12:00:00Z')
const days = (n: number): string =>
  new Date(NOW - n * 86_400_000).toISOString().slice(0, 10)

const base = (id: string, modified = days(0)) => ({
  id,
  title: id,
  created: days(60),
  modified,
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
const note = (id: string, p: Partial<Note> = {}): Note => ({
  ...base(id),
  type: 'note',
  ...p,
})

describe('progressByProject', () => {
  it('returns no ratio rather than zero when the project has no action', () => {
    const [a] = progressByProject([project('p')])
    // Telling « not started » from « not measurable »: zero would be a lie.
    expect(a.ratio).toBeNull()
    expect(a.total).toBe(0)
  })

  it('counts only the project’s own actions', () => {
    const entities: Entity[] = [
      project('p'),
      action('a1', { project: 'p', status: 'fait' }),
      action('a2', { project: 'p' }),
      action('a3', { project: 'autre', status: 'fait' }),
    ]
    const [a] = progressByProject(entities)
    expect(a).toMatchObject({ total: 2, done: 1, ratio: 0.5 })
  })
})

describe('actionsWithoutDue', () => {
  it('ignores actions already closed', () => {
    const entities: Entity[] = [
      action('ouverte'),
      action('faite', { status: 'fait' }),
      action('annulee', { status: 'annule' }),
      action('datee', { due: days(-5) }),
    ]
    expect(actionsWithoutDue(entities).map((a) => a.id)).toEqual(['ouverte'])
  })
})

describe('overdueActions', () => {
  it('keeps only the passed due dates of open actions', () => {
    const entities: Entity[] = [
      action('retard', { due: days(3) }),
      action('future', { due: days(-3) }),
      action('faite', { due: days(3), status: 'fait' }),
      action('sans-date'),
    ]
    expect(overdueActions(entities, NOW).map((a) => a.id)).toEqual(['retard'])
  })
})

describe('dormantProjects', () => {
  it('counts the activity of attached entities, not the project’s alone', () => {
    const entities: Entity[] = [
      project('p', { modified: days(90) }),
      action('a', { project: 'p', modified: days(2) }),
    ]
    // The project has not moved in 90 days, but one of its actions has.
    expect(dormantProjects(entities, 30, NOW)).toEqual([])
  })

  it('flags an active project with no activity at all', () => {
    const entities: Entity[] = [project('p', { modified: days(90) })]
    expect(dormantProjects(entities, 30, NOW)[0]).toMatchObject({ days: 90 })
  })

  it('ignores projects that are not active', () => {
    const entities: Entity[] = [project('p', { status: 'en-pause', modified: days(90) })]
    expect(dormantProjects(entities, 30, NOW)).toEqual([])
  })
})

describe('orphanNotes', () => {
  it('spares a note attached to a project or carrying links', () => {
    const entities: Entity[] = [
      note('seule'),
      note('rattachee', { project: 'p' }),
      { ...note('liee'), links: ['p'] },
    ]
    expect(orphanNotes(entities).map((n) => n.id)).toEqual(['seule'])
  })
})

describe('tableau', () => {
  it('returns no mean age when no action is open', () => {
    expect(board([project('p')], NOW).meanAgeOfOpenActions).toBeNull()
  })
})

describe('actionableActions', () => {
  const vault: Entity[] = [
    project('Vivant'),
    project('En pause', { status: 'en-pause' }),
    action('Prête', { project: 'Vivant' }),
    action('En cours', { status: 'en-cours', project: 'Vivant' }),
    action('Bloquée', { status: 'en-attente', project: 'Vivant', attendDe: 'Marie' }),
    action('Dort', { project: 'En pause' }),
    action('Libre'),
    action('Faite', { status: 'fait', project: 'Vivant' }),
  ]

  it('drops what is done, what is waiting, and what sleeps in a paused project', () => {
    expect(actionableActions(vault).map((a) => a.title)).toEqual([
      'Prête',
      'En cours',
      'Libre',
    ])
  })

  /** An action attached to nothing is scattered, not blocked: it stays. */
  it('keeps an action with no project', () => {
    expect(actionableActions(vault).map((a) => a.title)).toContain('Libre')
  })
})

describe('enAttente', () => {
  const vault: Entity[] = [
    action('A', { status: 'en-attente', attendDe: 'Marie' }),
    action('B', { status: 'en-attente', attendDe: 'Marie' }),
    action('C', { status: 'en-attente', attendDe: 'Paul' }),
    action('D', { status: 'en-attente' }),
    action('E'),
  ]

  it('groups by who is blocking, the most blocking first', () => {
    expect(enAttente(vault).map((g) => [g.qui, g.actions.length])).toEqual([
      ['Marie', 2],
      ['Paul', 1],
      ['', 1],
    ])
  })

  it('keeps only what is really waiting', () => {
    expect(
      enAttente(vault)
        .flatMap((g) => g.actions)
        .map((a) => a.title),
    ).not.toContain('E')
  })
})

describe('isActionOpen, with waiting', () => {
  /**
   * A waiting action stays **open**: it is not settled, it is simply not
   * yours today. Counting it as closed would make it vanish from the
   * indicators — and that is exactly how a follow-up gets forgotten.
   */
  it('counts a waiting action among the open ones', () => {
    const t = board([action('a', { status: 'en-attente', attendDe: 'Marie' })])
    expect(t.actionsOuvertes).toBe(1)
    expect(t.actionsEnAttente).toBe(1)
    expect(t.actionableActions).toBe(0)
  })
})

describe('byRequester', () => {
  const a = (id: string, status: string, requestedBy?: string) =>
    ({
      id,
      type: 'action',
      title: id,
      content: '',
      status,
      origin: 'manuel',
      requestedBy,
      created: '2026-12-01',
      modified: '2026-12-01',
    }) as Entity

  it('groups the open actions by who asked, the busiest first', () => {
    const groups = byRequester([
      a('1', 'a-faire', 'Direction'),
      a('2', 'en-cours', 'Équipe data'),
      a('3', 'en-attente', 'Équipe data'),
      a('4', 'fait', 'Direction'),
      a('5', 'a-faire'),
    ])
    expect(groups.map((g) => [g.qui, g.actions.length])).toEqual([
      ['Équipe data', 2],
      ['Direction', 1],
    ])
  })
})
