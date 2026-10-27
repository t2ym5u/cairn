import { describe, expect, it } from 'vitest'
import {
  actionsEnRetard,
  actionsSansEcheance,
  avancementParProjet,
  notesOrphelines,
  projetsDormants,
  tableau,
} from './kpi'
import type { Action, Entity, Note, Project } from './types'

const MAINTENANT = Date.parse('2026-10-21T12:00:00Z')
const days = (n: number): string =>
  new Date(MAINTENANT - n * 86_400_000).toISOString().slice(0, 10)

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

describe('avancementParProjet', () => {
  it("rend un ratio nul plutôt que zéro quand le projet n'a aucune action", () => {
    const [a] = avancementParProjet([project('p')])
    // Telling « not started » from « not measurable »: zero would be a lie.
    expect(a.ratio).toBeNull()
    expect(a.total).toBe(0)
  })

  it('ne compte que les actions du projet', () => {
    const entities: Entity[] = [
      project('p'),
      action('a1', { project: 'p', status: 'fait' }),
      action('a2', { project: 'p' }),
      action('a3', { project: 'autre', status: 'fait' }),
    ]
    const [a] = avancementParProjet(entities)
    expect(a).toMatchObject({ total: 2, terminees: 1, ratio: 0.5 })
  })
})

describe('actionsSansEcheance', () => {
  it('ignore les actions déjà closes', () => {
    const entities: Entity[] = [
      action('ouverte'),
      action('faite', { status: 'fait' }),
      action('annulee', { status: 'annule' }),
      action('datee', { due: days(-5) }),
    ]
    expect(actionsSansEcheance(entities).map((a) => a.id)).toEqual(['ouverte'])
  })
})

describe('actionsEnRetard', () => {
  it('ne retient que les échéances dépassées des actions ouvertes', () => {
    const entities: Entity[] = [
      action('retard', { due: days(3) }),
      action('future', { due: days(-3) }),
      action('faite', { due: days(3), status: 'fait' }),
      action('sans-date'),
    ]
    expect(actionsEnRetard(entities, MAINTENANT).map((a) => a.id)).toEqual(['retard'])
  })
})

describe('projetsDormants', () => {
  it("compte l'activité des entités rattachées, pas seulement celle du projet", () => {
    const entities: Entity[] = [
      project('p', { modified: days(90) }),
      action('a', { project: 'p', modified: days(2) }),
    ]
    // The project has not moved in 90 days, but one of its actions has.
    expect(projetsDormants(entities, 30, MAINTENANT)).toEqual([])
  })

  it('signale un project actif sans aucune activité', () => {
    const entities: Entity[] = [project('p', { modified: days(90) })]
    expect(projetsDormants(entities, 30, MAINTENANT)[0]).toMatchObject({ days: 90 })
  })

  it('ignore les projects qui ne sont pas actifs', () => {
    const entities: Entity[] = [project('p', { status: 'en-pause', modified: days(90) })]
    expect(projetsDormants(entities, 30, MAINTENANT)).toEqual([])
  })
})

describe('notesOrphelines', () => {
  it('épargne une note rattachée à un project ou porteuse de links', () => {
    const entities: Entity[] = [
      note('seule'),
      note('rattachee', { project: 'p' }),
      { ...note('liee'), links: ['p'] },
    ]
    expect(notesOrphelines(entities).map((n) => n.id)).toEqual(['seule'])
  })
})

describe('tableau', () => {
  it("rend un âge moyen nul quand aucune action n'est ouverte", () => {
    expect(tableau([project('p')], MAINTENANT).ageMoyenActionsOuvertes).toBeNull()
  })
})
