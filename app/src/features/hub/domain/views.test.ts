import { describe, expect, it } from 'vitest'
import { versEntite } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { chronologie, colonnes, dateCalendaire, grille } from './views'

const e = (id: string, front: string): Entity =>
  versEntite(id, `---\n${front}\n---\n`, '2026-01-01')

const ACTIONS = [
  e('a1.md', 'type: action\ntitre: Bêta\nstatut: a-faire\necheance: 2026-03-10'),
  e('a2.md', 'type: action\ntitre: Alpha\nstatut: fait\necheance: 2026-03-10'),
  e('a3.md', 'type: action\ntitre: Gamma\nstatut: a-faire'),
]

describe('dateCalendaire', () => {
  it('prend l’échéance d’une action ou d’un projet', () => {
    expect(dateCalendaire(ACTIONS[0])).toBe('2026-03-10')
    expect(dateCalendaire(e('p.md', 'type: projet\necheance: 2026-05-01'))).toBe(
      '2026-05-01',
    )
  })

  it('prend la date d’une réunion ou d’une décision', () => {
    expect(dateCalendaire(e('r.md', 'type: reunion\ndate: 2026-02-02'))).toBe(
      '2026-02-02',
    )
    expect(dateCalendaire(e('d.md', 'type: decision\ndate: 2026-02-03'))).toBe(
      '2026-02-03',
    )
  })

  it('rend undefined pour ce qui n’a pas sa place sur un calendrier', () => {
    expect(dateCalendaire(ACTIONS[2])).toBeUndefined()
    expect(dateCalendaire(e('n.md', 'type: note'))).toBeUndefined()
  })
})

describe('grille', () => {
  // Mars 2026 commence un dimanche et finit un mardi.
  const g = grille(ACTIONS, new Date('2026-03-15T12:00:00'))

  it('rend des semaines entières, pour que la grille reste rectangulaire', () => {
    expect(g.length % 7).toBe(0)
    expect(new Date(`${g[0].date}T12:00:00`).getDay()).toBe(1)
  })

  it('couvre tout le mois et marque le débordement', () => {
    expect(g.some((j) => j.date === '2026-03-01')).toBe(true)
    expect(g.some((j) => j.date === '2026-03-31')).toBe(true)
    expect(g.find((j) => j.date === '2026-02-23')?.horsMois).toBe(true)
    expect(g.find((j) => j.date === '2026-03-15')?.horsMois).toBe(false)
  })

  it('pose chaque entité sur son jour, par ordre alphabétique', () => {
    const jour = g.find((j) => j.date === '2026-03-10')!
    expect(jour.entities.map((x) => x.title)).toEqual(['Alpha', 'Bêta'])
  })

  it('laisse de côté ce qui n’a pas de date', () => {
    expect(g.flatMap((j) => j.entities).map((x) => x.title)).not.toContain('Gamma')
  })
})

describe('colonnes', () => {
  const ORDRE = ['a-faire', 'en-cours', 'fait', 'annule']

  it('respecte l’ordre donné, pas l’alphabet', () => {
    const c = colonnes(ACTIONS, 'status', ORDRE)
    expect(c.map((x) => x.valeur)).toEqual(['a-faire', 'fait'])
  })

  it('range en dernier ce qui n’a pas de valeur, sans rien perdre', () => {
    const c = colonnes(ACTIONS, 'due', [])
    expect(c.at(-1)!.valeur).toBe('')
    expect(c.flatMap((x) => x.entities)).toHaveLength(3)
  })

  it('place après l’ordre connu les valeurs qu’il ignore', () => {
    const avec = [...ACTIONS, e('a4.md', 'type: action\ntitre: Delta\nstatut: inconnu')]
    expect(colonnes(avec, 'status', ORDRE).map((x) => x.valeur)).toEqual([
      'a-faire',
      'fait',
      'inconnu',
    ])
  })
})

describe('chronologie', () => {
  const entites = [
    e('r1.md', 'type: reunion\ntitre: Janvier\ndate: 2026-01-10'),
    e('r2.md', 'type: reunion\ntitre: Mars\ndate: 2026-03-02'),
    e('r3.md', 'type: reunion\ntitre: Mars bis\ndate: 2026-03-20'),
    e('n.md', 'type: note\ntitre: Sans date'),
  ]

  it('groupe par mois, du plus récent au plus ancien', () => {
    expect(chronologie(entites).map((m) => m.mois)).toEqual(['2026-03', '2026-01'])
  })

  it('ordonne chaque mois du plus récent au plus ancien', () => {
    expect(chronologie(entites)[0].entities.map((x) => x.title)).toEqual([
      'Mars bis',
      'Mars',
    ])
  })

  it('écarte ce qui n’a pas de date : une entrée sans date n’a pas de place', () => {
    expect(
      chronologie(entites)
        .flatMap((m) => m.entities)
        .map((x) => x.title),
    ).not.toContain('Sans date')
  })
})
