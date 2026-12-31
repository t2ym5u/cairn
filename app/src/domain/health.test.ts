import { describe, expect, it } from 'vitest'
import { projectHealth } from './health'
import type { Action, Entity, Project } from './types'

const NOW = Date.parse('2026-12-31T10:00:00')
const day = (offset: number) =>
  new Date(NOW + offset * 86_400_000).toISOString().slice(0, 10)

const project = (over: Partial<Project> = {}): Project =>
  ({
    id: 'projets/p.md',
    type: 'projet',
    title: 'P',
    content: '',
    status: 'actif',
    milestones: [],
    created: day(-10),
    modified: day(-1),
    ...over,
  }) as Project

const action = (over: Partial<Action> = {}): Action =>
  ({
    id: `actions/${Math.random()}.md`,
    type: 'action',
    title: 'A',
    content: '',
    status: 'a-faire',
    origin: 'manuel',
    project: 'projets/p.md',
    created: day(-5),
    modified: day(-1),
    ...over,
  }) as Action

const health = (p: Project, others: Entity[]) => projectHealth(p, [p, ...others], NOW)
const keys = (p: Project, others: Entity[]) =>
  health(p, others)?.reasons.map((r) => r.cle)

describe('projectHealth', () => {
  it('is green when the project has open work, dated, and nothing late', () => {
    expect(health(project({ due: day(60) }), [action({ due: day(5) })])).toEqual({
      level: 'vert',
      reasons: [],
    })
  })

  it('is red once the project’s due date has passed', () => {
    const h = health(project({ due: day(-3) }), [action()])
    expect(h?.level).toBe('rouge')
    expect(h?.reasons[0]).toEqual({ cle: 'health.projectOverdue', params: { n: 3 } })
  })

  it('is red when one of its open actions is late', () => {
    expect(health(project(), [action({ due: day(-1) })])?.level).toBe('rouge')
    expect(keys(project(), [action({ due: day(-1), status: 'fait' })])).not.toContain(
      'health.actionsOverdue',
    )
  })

  it('turns amber when the due date is near and work remains', () => {
    const h = health(project({ due: day(10) }), [action({ due: day(5) })])
    expect(h?.level).toBe('orange')
    expect(h?.reasons).toEqual([{ cle: 'health.dueSoon', params: { n: 1, days: 10 } }])
  })

  it('turns amber when a wait has dragged on', () => {
    const waiting = action({ status: 'en-attente', modified: day(-20) })
    expect(keys(project(), [waiting])).toContain('health.waitingTooLong')
    const recent = action({ status: 'en-attente', modified: day(-2) })
    expect(keys(project(), [recent])).not.toContain('health.waitingTooLong')
  })

  it('turns amber when nothing is planned', () => {
    expect(keys(project(), [action({ status: 'fait' })])).toEqual([
      'health.nothingPlanned',
    ])
  })

  it('turns amber when nothing has moved for a month', () => {
    const asleep = project({ modified: day(-40) })
    expect(keys(asleep, [action({ modified: day(-40), created: day(-50) })])).toContain(
      'health.dormant',
    )
  })

  it('puts red reasons before amber ones', () => {
    const h = health(project({ due: day(-2) }), [action({ status: 'fait' })])
    expect(h?.reasons.map((r) => r.cle)).toEqual([
      'health.projectOverdue',
      'health.nothingPlanned',
    ])
  })

  it('has no colour for a project that is not active', () => {
    expect(health(project({ status: 'en-pause' }), [])).toBeNull()
  })
})
