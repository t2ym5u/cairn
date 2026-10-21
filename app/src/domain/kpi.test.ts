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
const jours = (n: number): string =>
  new Date(MAINTENANT - n * 86_400_000).toISOString().slice(0, 10)

const base = (id: string, modified = jours(0)) => ({
  id, title: id, created: jours(60), modified, content: '', links: [], tags: [],
})

const project = (id: string, p: Partial<Project> = {}): Project => ({
  ...base(id), type: 'projet', status: 'actif', milestones: [], ...p,
})
const action = (id: string, p: Partial<Action> = {}): Action => ({
  ...base(id), type: 'action', status: 'a-faire', origin: 'manuel', ...p,
})
const note = (id: string, p: Partial<Note> = {}): Note => ({
  ...base(id), type: 'note', ...p,
})

describe('avancementParProjet', () => {
  it('rend un ratio nul plutôt que zéro quand le projet n\'a aucune action', () => {
    const [a] = avancementParProjet([project('p')])
    // Distinguer « pas commencé » de « non mesurable » : zéro serait un mensonge.
    expect(a.ratio).toBeNull()
    expect(a.total).toBe(0)
  })

  it('ne compte que les actions du projet', () => {
    const entites: Entity[] = [
      project('p'),
      action('a1', { project: 'p', status: 'fait' }),
      action('a2', { project: 'p' }),
      action('a3', { project: 'autre', status: 'fait' }),
    ]
    const [a] = avancementParProjet(entites)
    expect(a).toMatchObject({ total: 2, terminees: 1, ratio: 0.5 })
  })
})

describe('actionsSansEcheance', () => {
  it('ignore les actions déjà closes', () => {
    const entites: Entity[] = [
      action('ouverte'),
      action('faite', { status: 'fait' }),
      action('annulee', { status: 'annule' }),
      action('datee', { due: jours(-5) }),
    ]
    expect(actionsSansEcheance(entites).map((a) => a.id)).toEqual(['ouverte'])
  })
})

describe('actionsEnRetard', () => {
  it('ne retient que les échéances dépassées des actions ouvertes', () => {
    const entites: Entity[] = [
      action('retard', { due: jours(3) }),
      action('future', { due: jours(-3) }),
      action('faite', { due: jours(3), status: 'fait' }),
      action('sans-date'),
    ]
    expect(actionsEnRetard(entites, MAINTENANT).map((a) => a.id)).toEqual(['retard'])
  })
})

describe('projetsDormants', () => {
  it('compte l\'activité des entités rattachées, pas seulement celle du projet', () => {
    const entites: Entity[] = [
      project('p', { modified: jours(90) }),
      action('a', { project: 'p', modified: jours(2) }),
    ]
    // Le project n'a pas bougé depuis 90 jours, mais une de ses actions, si.
    expect(projetsDormants(entites, 30, MAINTENANT)).toEqual([])
  })

  it('signale un project actif sans aucune activité', () => {
    const entites: Entity[] = [project('p', { modified: jours(90) })]
    expect(projetsDormants(entites, 30, MAINTENANT)[0]).toMatchObject({ jours: 90 })
  })

  it('ignore les projects qui ne sont pas actifs', () => {
    const entites: Entity[] = [project('p', { status: 'en-pause', modified: jours(90) })]
    expect(projetsDormants(entites, 30, MAINTENANT)).toEqual([])
  })
})

describe('notesOrphelines', () => {
  it('épargne une note rattachée à un project ou porteuse de links', () => {
    const entites: Entity[] = [
      note('seule'),
      note('rattachee', { project: 'p' }),
      { ...note('liee'), links: ['p'] },
    ]
    expect(notesOrphelines(entites).map((n) => n.id)).toEqual(['seule'])
  })
})

describe('tableau', () => {
  it('rend un âge moyen nul quand aucune action n\'est ouverte', () => {
    expect(tableau([project('p')], MAINTENANT).ageMoyenActionsOuvertes).toBeNull()
  })
})
