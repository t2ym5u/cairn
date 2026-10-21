import { describe, expect, it } from 'vitest'
import { fenetreDepuis, gantt } from './gantt'
import type { Action, Entity, Project } from './types'

const FENETRE = new Date('2026-10-05T00:00:00') // un lundi
const NB = 28

const base = (id: string) => ({
  id, title: id, created: '2026-01-01', modified: '2026-01-01',
  content: '', links: [], tags: [],
})
const project = (id: string, p: Partial<Project> = {}): Project => ({
  ...base(id), type: 'projet', status: 'actif', milestones: [], ...p,
})
const action = (id: string, p: Partial<Action> = {}): Action => ({
  ...base(id), type: 'action', status: 'a-faire', origin: 'manuel', ...p,
})

const ligne = (g: ReturnType<typeof gantt>, id: string) =>
  g.lignes.find((l) => l.entite.id === id)

describe('gantt', () => {
  it('place une barre sur ses bornes', () => {
    const e: Entity[] = [project('p', { start: '2026-10-05', due: '2026-10-09' })]
    expect(ligne(gantt(e, FENETRE, NB), 'p')).toMatchObject({
      debutIndex: 0, finIndex: 4, deborde: { avant: false, apres: false },
    })
  })

  it('rogne et signale ce qui déborde de la fenêtre', () => {
    // Sans ce rognage, la barre sortirait de la grille ; sans le signalement,
    // on croirait que le project commence le premier jour affiché.
    const e: Entity[] = [project('p', { start: '2026-09-01', due: '2026-12-01' })]
    expect(ligne(gantt(e, FENETRE, NB), 'p')).toMatchObject({
      debutIndex: 0, finIndex: NB - 1, deborde: { avant: true, apres: true },
    })
  })

  it('rend un jalon plutôt qu\'une barre quand le début manque', () => {
    const e: Entity[] = [project('p', { due: '2026-10-09' })]
    expect(ligne(gantt(e, FENETRE, NB), 'p')).toMatchObject({ debutIndex: null, finIndex: 4 })
  })

  it('écarte un projet sans aucune date : il n\'a rien à dire sur un axe', () => {
    expect(gantt([project('p')], FENETRE, NB).lignes).toEqual([])
  })

  it('écarte ce qui tombe entièrement hors fenêtre', () => {
    const e: Entity[] = [
      project('avant', { start: '2026-01-01', due: '2026-02-01' }),
      project('apres', { start: '2027-01-01', due: '2027-02-01' }),
    ]
    expect(gantt(e, FENETRE, NB).lignes).toEqual([])
  })

  it('range les actions sous leur projet', () => {
    const e: Entity[] = [
      project('p', { start: '2026-10-05', due: '2026-10-20' }),
      action('a', { project: 'p', start: '2026-10-06', due: '2026-10-08' }),
    ]
    const g = gantt(e, FENETRE, NB)
    expect(g.lignes.map((l) => [l.entite.id, l.niveau])).toEqual([
      ['p', 0], ['a', 1],
    ])
  })

  it('garde une action datée même si son projet n\'est pas plaçable', () => {
    const e: Entity[] = [
      project('p'),
      action('a', { project: 'p', due: '2026-10-08' }),
    ]
    expect(gantt(e, FENETRE, NB).lignes.map((l) => l.entite.id)).toEqual(['a'])
  })

  it('place les actions sans projet à la fin', () => {
    const e: Entity[] = [
      project('p', { start: '2026-10-05', due: '2026-10-20' }),
      action('orpheline', { due: '2026-10-07' }),
      action('a', { project: 'p', due: '2026-10-08' }),
    ]
    expect(gantt(e, FENETRE, NB).lignes.map((l) => l.entite.id)).toEqual([
      'p', 'a', 'orpheline',
    ])
  })

  it('masque les projets clos sauf demande expresse', () => {
    const e: Entity[] = [project('p', { status: 'termine', start: '2026-10-05', due: '2026-10-09' })]
    expect(gantt(e, FENETRE, NB).lignes).toEqual([])
    expect(gantt(e, FENETRE, NB, { tout: true }).lignes).toHaveLength(1)
  })

  it('positionne les jalons et écarte ceux qui sortent de la fenêtre', () => {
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
    expect(ligne(gantt(e, FENETRE, NB), 'p')!.milestones).toEqual([
      { title: 'dedans', index: 3, reached: true },
    ])
  })

  it('rapporte l\'avancement du projet', () => {
    const e: Entity[] = [
      project('p', { start: '2026-10-05', due: '2026-10-20' }),
      action('a1', { project: 'p', status: 'fait', due: '2026-10-06' }),
      action('a2', { project: 'p', due: '2026-10-07' }),
    ]
    expect(ligne(gantt(e, FENETRE, NB), 'p')!.avancement).toBe(0.5)
  })

  it('donne une barre d\'au moins un jour à une entité d\'un seul jour', () => {
    const e: Entity[] = [project('p', { start: '2026-10-07', due: '2026-10-07' })]
    const l = ligne(gantt(e, FENETRE, NB), 'p')!
    expect(l.finIndex - (l.debutIndex ?? 0)).toBe(0)
  })
})

describe('fenetreDepuis', () => {
  it('démarre deux semaines avant le lundi courant', () => {
    const f = fenetreDepuis(new Date('2026-10-21T12:00:00'), 8)
    // Lundi 19 octobre, moins 14 jours.
    expect(f.start.getDate()).toBe(5)
    expect(f.nbJours).toBe(56)
  })
})
