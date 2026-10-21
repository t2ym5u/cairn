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
/** Jour calendaire décalé de `n`, en local — pas une addition de millisecondes. */
const jour = (n: number): string => {
  const d = new Date(MAINTENANT)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

const base = (id: string) => ({
  id, title: id, created: jour(-60), modified: jour(0), content: '', links: [], tags: [],
})
const action = (id: string, p: Partial<Action> = {}): Action => ({
  ...base(id), type: 'action', status: 'a-faire', origin: 'manuel', ...p,
})
const meeting = (id: string, p: Partial<Meeting> = {}): Meeting => ({
  ...base(id), type: 'reunion', date: jour(0), participants: [], projects: [], ...p,
})
const project = (id: string, p: Partial<Project> = {}): Project => ({
  ...base(id), type: 'projet', status: 'actif', milestones: [], ...p,
})
const decision = (id: string, p: Partial<Decision> = {}): Decision => ({
  ...base(id), type: 'decision', date: jour(0), context: '', choice: '', consequences: '', ...p,
})

describe('tranche', () => {
  it('classe par rapport au jour, pas à l\'heure', () => {
    // Une échéance « aujourd'hui » ne bascule pas en retard parce qu'il est 14 h.
    expect(tranche(jour(0), MAINTENANT)).toBe('aujourdhui')
    expect(tranche(jour(-1), MAINTENANT)).toBe('retard')
    expect(tranche(jour(3), MAINTENANT)).toBe('semaine')
    expect(tranche(jour(7), MAINTENANT)).toBe('semaine')
    expect(tranche(jour(8), MAINTENANT)).toBe('plus-tard')
    expect(tranche(undefined, MAINTENANT)).toBe('sans-date')
  })

  it('traite une date illisible comme une absence de date', () => {
    expect(tranche('pas une date', MAINTENANT)).toBe('sans-date')
  })

  it('reste juste à travers un changement d\'heure', () => {
    // Le 25 octobre 2026 est le passage à l'heure d'hiver en Europe. Avec une
    // addition de millisecondes, « dans 7 jours » tombait un jour trop tôt.
    const veille = Date.parse('2026-10-21T14:00:00')
    expect(tranche('2026-10-28', veille)).toBe('semaine')
    expect(tranche('2026-10-29', veille)).toBe('plus-tard')
  })
})

describe('agenda', () => {
  it('écarte les actions closes', () => {
    const e: Entity[] = [action('faite', { status: 'fait', due: jour(0) })]
    expect(agenda(e, MAINTENANT)).toEqual([])
  })

  it('n\'affiche pas une réunion passée comme en retard', () => {
    // Une réunion a eu lieu ou n'a pas eu lieu ; elle n'est jamais « en retard ».
    const e: Entity[] = [meeting('hier', { date: jour(-2) })]
    expect(agenda(e, MAINTENANT)).toEqual([])
  })

  it('groupe et ordonne par date dans chaque tranche', () => {
    const e: Entity[] = [
      action('tard', { due: jour(5) }),
      action('tot', { due: jour(2) }),
      action('retard', { due: jour(-3) }),
    ]
    const g = agenda(e, MAINTENANT)
    expect(g.map((x) => x.cle)).toEqual(['retard', 'semaine'])
    expect(g[1].lignes.map((l) => l.entite.id)).toEqual(['tot', 'tard'])
  })

  it('range les actions sans échéance en dernier', () => {
    const e: Entity[] = [action('sans'), action('avec', { due: jour(1) })]
    expect(agenda(e, MAINTENANT).map((g) => g.cle)).toEqual(['semaine', 'sans-date'])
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
    expect(j.map((m) => m.cle)).toEqual(['2026-10', '2026-08'])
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
    // Un résumé vide vaut mieux qu'une liste de zéros.
    const e: Entite[] = [projet('p'), action('a', { echeance: jour(-1) })]
    const s = resume(e, MAINTENANT)
    expect(s.map((x) => x.cle)).toEqual(['retard'])
    expect(s[0].nombre).toBe(1)
  })

  it('se tait sur un coffre sans project', () => {
    // Rien à dire tant que rien n'est structuré : le bruit découragerait.
    expect(resume([action('a', { due: jour(-1) })], MAINTENANT)).toEqual([])
  })

  it('signale les projets dormants selon le seuil donné', () => {
    const e: Entity[] = [project('p', { modified: jour(-90) })]
    expect(resume(e, MAINTENANT, 30).map((s) => s.cle)).toContain('dormants')
    expect(resume(e, MAINTENANT, 365).map((s) => s.cle)).not.toContain('dormants')
  })
})

describe('parJour', () => {
  const evenement = (start: string) => ({
    id: start, title: 'RDV', start, journeeEntiere: false, calendrier: 'Pro',
  })

  it('pose chaque élément sur son jour', () => {
    const e: Entity[] = [
      action('a', { due: jour(1) }),
      meeting('r', { date: jour(2) }),
    ]
    const j = parJour(e, [evenement(`${jour(1)}T09:00:00`)], new Date(MAINTENANT), 3)
    expect(j[0].lignes).toHaveLength(0)
    expect(j[1].lignes.map((l) => l.entite.id)).toEqual(['a'])
    expect(j[1].evenements).toHaveLength(1)
    expect(j[2].lignes.map((l) => l.entite.id)).toEqual(['r'])
  })

  it('écarte les actions sans échéance : une grille ne sait pas où les poser', () => {
    const j = parJour([action('sans')], [], new Date(MAINTENANT), 3)
    expect(j.every((x) => x.lignes.length === 0)).toBe(true)
  })

  it('écarte les actions closes', () => {
    const e: Entity[] = [action('faite', { status: 'fait', due: jour(0) })]
    expect(parJour(e, [], new Date(MAINTENANT), 1)[0].lignes).toEqual([])
  })

  it('rend toujours le nombre de jours demandé', () => {
    expect(parJour([], [], new Date(MAINTENANT), 7)).toHaveLength(7)
  })

  it('ignore ce qui tombe hors de la fenêtre', () => {
    const e: Entity[] = [action('loin', { due: jour(30) })]
    const j = parJour(e, [], new Date(MAINTENANT), 7)
    expect(j.every((x) => x.lignes.length === 0)).toBe(true)
  })
})

describe('lundiDe', () => {
  it('recule jusqu\'au lundi, et ne bouge pas un lundi', () => {
    // 2026-10-21 est un mercredi.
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
    // Le 1er octobre 2026 est un jeudi : la grille démarre le lundi 28 septembre.
    expect(jourIso(g.start)).toBe('2026-09-28')
    expect(g.nbJours).toBe(42)
  })

  it('couvre un mois commençant un lundi sans semaine vide en tête', () => {
    const g = grilleMois(new Date('2026-06-10T12:00:00'))
    expect(jourIso(g.start)).toBe('2026-06-01')
  })
})
