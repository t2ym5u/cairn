import { describe, expect, it } from 'vitest'
import {
  agenda,
  grilleMois,
  jourIso,
  journalDecisions,
  lundiDe,
  parJour,
  resume,
  tranche,
} from './agenda'
import type { Action, Decision, Entity, Project, Meeting } from './types'

const MAINTENANT = Date.parse('2026-10-21T14:00:00')
/** Calendar day shifted by `n`, in local time — not an addition of milliseconds. */
const day = (n: number): string => {
  const d = new Date(MAINTENANT)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

const base = (id: string) => ({
  id,
  title: id,
  created: day(-60),
  modified: day(0),
  content: '',
  links: [],
  tags: [],
})
const action = (id: string, p: Partial<Action> = {}): Action => ({
  ...base(id),
  type: 'action',
  status: 'a-faire',
  origin: 'manuel',
  ...p,
})
const meeting = (id: string, p: Partial<Meeting> = {}): Meeting => ({
  ...base(id),
  type: 'reunion',
  date: day(0),
  participants: [],
  projects: [],
  ...p,
})
const project = (id: string, p: Partial<Project> = {}): Project => ({
  ...base(id),
  type: 'projet',
  status: 'actif',
  milestones: [],
  ...p,
})
const decision = (id: string, p: Partial<Decision> = {}): Decision => ({
  ...base(id),
  type: 'decision',
  date: day(0),
  context: '',
  choice: '',
  consequences: '',
  ...p,
})

describe('tranche', () => {
  it("classe par rapport au jour, pas à l'heure", () => {
    // A due date of « today » does not turn overdue just because it is 2 p.m.
    expect(tranche(day(0), MAINTENANT)).toBe('aujourdhui')
    expect(tranche(day(-1), MAINTENANT)).toBe('retard')
    expect(tranche(day(3), MAINTENANT)).toBe('semaine')
    expect(tranche(day(7), MAINTENANT)).toBe('semaine')
    expect(tranche(day(8), MAINTENANT)).toBe('plus-tard')
    expect(tranche(undefined, MAINTENANT)).toBe('sans-date')
  })

  it('traite une date illisible comme une absence de date', () => {
    expect(tranche('pas une date', MAINTENANT)).toBe('sans-date')
  })

  it("reste juste à travers un changement d'heure", () => {
    // 25 October 2026 is the European daylight-saving change. With an addition
    // of milliseconds, « in 7 days » landed a day too early.
    const veille = Date.parse('2026-10-21T14:00:00')
    expect(tranche('2026-10-28', veille)).toBe('semaine')
    expect(tranche('2026-10-29', veille)).toBe('plus-tard')
  })
})

describe('agenda', () => {
  it('écarte les actions closes', () => {
    const e: Entity[] = [action('faite', { status: 'fait', due: day(0) })]
    expect(agenda(e, MAINTENANT)).toEqual([])
  })

  it("n'affiche pas une réunion passée comme en retard", () => {
    // A meeting happened or it did not; it is never « overdue ».
    const e: Entity[] = [meeting('hier', { date: day(-2) })]
    expect(agenda(e, MAINTENANT)).toEqual([])
  })

  it('groupe et ordonne par date dans chaque tranche', () => {
    const e: Entity[] = [
      action('tard', { due: day(5) }),
      action('tot', { due: day(2) }),
      action('retard', { due: day(-3) }),
    ]
    const g = agenda(e, MAINTENANT)
    expect(g.map((x) => x.key)).toEqual(['retard', 'semaine'])
    expect(g[1].rows.map((l) => l.entity.id)).toEqual(['tot', 'tard'])
  })

  it('range les actions sans échéance en dernier', () => {
    const e: Entity[] = [action('sans'), action('avec', { due: day(1) })]
    expect(agenda(e, MAINTENANT).map((g) => g.key)).toEqual(['semaine', 'sans-date'])
  })
})

describe('journalDecisions', () => {
  it('ordonne du plus récent au plus ancien, groupé par mois', () => {
    const e: Entity[] = [
      decision('vieille', { date: '2026-08-02' }),
      decision('recente', { date: '2026-10-15' }),
      decision('meme-mois', { date: '2026-10-03' }),
    ]
    const j = journalDecisions(e)
    expect(j.map((m) => m.key)).toEqual(['2026-10', '2026-08'])
    expect(j[0].decisions.map((d) => d.id)).toEqual(['recente', 'meme-mois'])
  })

  it('filtre par projet', () => {
    const e: Entity[] = [
      decision('a', { project: 'p1' }),
      decision('b', { project: 'p2' }),
    ]
    expect(journalDecisions(e, 'p1')[0].decisions.map((d) => d.id)).toEqual(['a'])
  })
})

describe('resume', () => {
  it('ne rend que les signaux non nuls', () => {
    // An empty digest beats a list of zeroes.
    const e: Entity[] = [project('p'), action('a', { due: day(-1) })]
    const s = resume(e, MAINTENANT)
    expect(s.map((x) => x.key)).toEqual(['retard'])
    expect(s[0].nombre).toBe(1)
  })

  it('se tait sur un coffre sans project', () => {
    // Nothing to say while nothing is structured: the noise would put one off.
    expect(resume([action('a', { due: day(-1) })], MAINTENANT)).toEqual([])
  })

  it('signale les projets dormants selon le seuil donné', () => {
    const e: Entity[] = [project('p', { modified: day(-90) })]
    expect(resume(e, MAINTENANT, 30).map((s) => s.key)).toContain('dormants')
    expect(resume(e, MAINTENANT, 365).map((s) => s.key)).not.toContain('dormants')
  })
})

describe('parJour', () => {
  const evenement = (start: string) => ({
    id: start,
    title: 'RDV',
    start,
    journeeEntiere: false,
    calendrier: 'Pro',
  })

  it('pose chaque élément sur son jour', () => {
    const e: Entity[] = [action('a', { due: day(1) }), meeting('r', { date: day(2) })]
    const j = parJour(e, [evenement(`${day(1)}T09:00:00`)], new Date(MAINTENANT), 3)
    expect(j[0].rows).toHaveLength(0)
    expect(j[1].rows.map((l) => l.entity.id)).toEqual(['a'])
    expect(j[1].evenements).toHaveLength(1)
    expect(j[2].rows.map((l) => l.entity.id)).toEqual(['r'])
  })

  it('écarte les actions sans échéance : une grille ne sait pas où les poser', () => {
    const j = parJour([action('sans')], [], new Date(MAINTENANT), 3)
    expect(j.every((x) => x.rows.length === 0)).toBe(true)
  })

  it('écarte les actions closes', () => {
    const e: Entity[] = [action('faite', { status: 'fait', due: day(0) })]
    expect(parJour(e, [], new Date(MAINTENANT), 1)[0].rows).toEqual([])
  })

  it('rend toujours le nombre de jours demandé', () => {
    expect(parJour([], [], new Date(MAINTENANT), 7)).toHaveLength(7)
  })

  it('ignore ce qui tombe hors de la fenêtre', () => {
    const e: Entity[] = [action('loin', { due: day(30) })]
    const j = parJour(e, [], new Date(MAINTENANT), 7)
    expect(j.every((x) => x.rows.length === 0)).toBe(true)
  })
})

describe('lundiDe', () => {
  it("recule jusqu'au lundi, et ne bouge pas un lundi", () => {
    // 2026-10-21 is a Wednesday.
    expect(jourIso(lundiDe(new Date('2026-10-21T14:00:00')))).toBe('2026-10-19')
    expect(jourIso(lundiDe(new Date('2026-10-19T00:00:00')))).toBe('2026-10-19')
  })

  it('traite dimanche comme la fin de semaine, pas le début', () => {
    expect(jourIso(lundiDe(new Date('2026-10-25T10:00:00')))).toBe('2026-10-19')
  })
})

describe('grilleMois', () => {
  it('commence au lundi précédant le 1er et fait toujours six semaines', () => {
    const g = grilleMois(new Date('2026-10-15T12:00:00'))
    // 1 October 2026 is a Thursday: the grid starts on Monday 28 September.
    expect(jourIso(g.start)).toBe('2026-09-28')
    expect(g.nbJours).toBe(42)
  })

  it('couvre un mois commençant un lundi sans semaine vide en tête', () => {
    const g = grilleMois(new Date('2026-06-10T12:00:00'))
    expect(jourIso(g.start)).toBe('2026-06-01')
  })
})

describe('le résumé du jour, et l’attente', () => {
  it('signale ce qui attend, en information et non en alerte', () => {
    const vault: Entity[] = [
      project('p'),
      action('a1', { status: 'en-attente', attendDe: 'Marie' }),
      action('a2', { status: 'en-attente' }),
    ]
    const signal = resume(vault, MAINTENANT).find((s) => s.key === 'attente')
    expect(signal).toMatchObject({ nombre: 2, gravite: 'information' })
  })
})
