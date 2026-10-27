import { describe, expect, it } from 'vitest'
import { versEntite } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { bandeau } from './banner'

const MAINTENANT = Date.parse('2026-10-27T12:00:00Z')
const ilYA = (j: number) =>
  new Date(MAINTENANT - j * 86_400_000).toISOString().slice(0, 10)

const n = (id: string, front: string): Entity =>
  versEntite(id, `---\n${front}\n---\n`, '2026-01-01')

const cles = (e: Entity, autres: Entity[] = []) =>
  bandeau(e, { entities: [e, ...autres], maintenant: MAINTENANT }).map((m) => m.cle)

describe('le silence', () => {
  /**
   * La règle qui décide si la chose marche : un bandeau qui affiche toujours
   * quelque chose devient du papier peint en une semaine.
   */
  it('ne dit rien d’une action saine', () => {
    expect(
      cles(
        n(
          'a.md',
          `type: action\nstatut: a-faire\necheance: ${ilYA(-5)}\nprojet: p.md\ncree: ${ilYA(3)}`,
        ),
      ),
    ).toEqual([])
  })

  it('ne dit rien d’une note rattachée', () => {
    expect(cles(n('x.md', 'type: note\nprojet: p.md'))).toEqual([])
  })
})

describe('les actions', () => {
  it('dit depuis combien de temps ça attend, et qui', () => {
    const m = bandeau(
      n(
        'a.md',
        `type: action\nstatut: en-attente\nattendDe: Marie\nmodifie: ${ilYA(12)}\nprojet: p.md`,
      ),
      { entities: [], maintenant: MAINTENANT },
    )
    expect(m[0]).toMatchObject({ cle: 'banner.attendDepuis', ton: 'information' })
    expect(m[0].params).toEqual({ qui: 'Marie', n: 12 })
  })

  it('signale le retard, et c’est une alerte', () => {
    const m = bandeau(
      n(
        'a.md',
        `type: action\nstatut: a-faire\necheance: ${ilYA(4)}\nprojet: p.md\ncree: ${ilYA(5)}`,
      ),
      {
        entities: [],
        maintenant: MAINTENANT,
      },
    )
    expect(m[0]).toMatchObject({ cle: 'banner.enRetard', ton: 'alerte' })
    expect(m[0].params.n).toBe(4)
  })

  it('signale une action ouverte depuis trop longtemps', () => {
    expect(
      cles(
        n(
          'a.md',
          `type: action\nstatut: a-faire\necheance: ${ilYA(-1)}\nprojet: p.md\ncree: ${ilYA(200)}`,
        ),
      ),
    ).toContain('banner.ensablee')
  })

  it('se tait sur l’ensablement d’une action close', () => {
    expect(
      cles(n('a.md', `type: action\nstatut: fait\nprojet: p.md\ncree: ${ilYA(200)}`)),
    ).toEqual([])
  })
})

describe('les projets', () => {
  const actions = [
    n('a1.md', 'type: action\nstatut: fait\nprojet: p.md'),
    n('a2.md', 'type: action\nstatut: a-faire\nprojet: p.md'),
    n('a3.md', 'type: action\nstatut: en-attente\nprojet: p.md'),
  ]

  it('rend l’avancement et ce qui attend', () => {
    const m = bandeau(n('p.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(1)}`), {
      entities: actions,
      maintenant: MAINTENANT,
    })
    expect(m.map((x) => x.cle)).toEqual(['banner.projetEnAttente', 'banner.avancement'])
    expect(m.find((x) => x.cle === 'banner.avancement')!.params).toEqual({
      faites: 1,
      total: 3,
    })
  })

  /** Un projet actif sans aucune action est une intention, pas un projet. */
  it('alerte sur un projet sans la moindre action', () => {
    expect(cles(n('p.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(1)}`))).toEqual([
      'banner.aucuneAction',
    ])
  })

  it('signale un projet actif qui dort', () => {
    expect(
      cles(n('p.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(90)}`), actions),
    ).toContain('banner.dort')
  })

  it('ne reproche pas son sommeil à un projet en pause', () => {
    expect(
      cles(n('p.md', `type: projet\nstatut: en-pause\nmodifie: ${ilYA(90)}`), actions),
    ).not.toContain('banner.dort')
  })
})

describe('les réunions', () => {
  it('dit ce qui en est né', () => {
    const m = bandeau(n('r.md', 'type: reunion\ndate: 2026-10-01'), {
      entities: [n('a.md', 'type: action\nstatut: a-faire\nreunion: r.md\nprojet: p.md')],
      maintenant: MAINTENANT,
    })
    expect(m[0]).toMatchObject({ cle: 'banner.actionsNees' })
    expect(m[0].params.n).toBe(1)
  })

  /** Une réunion dont rien n'est sorti est la question que l'outil doit poser. */
  it('le dit aussi quand rien n’en est né', () => {
    expect(cles(n('r.md', 'type: reunion\ndate: 2026-10-01'))).toEqual([
      'banner.aucuneActionNee',
    ])
  })

  it('rappelle un enregistrement non transcrit', () => {
    expect(
      cles(n('r.md', 'type: reunion\ndate: 2026-10-01\naudio: _audio/a.webm')),
    ).toContain('banner.pasTranscrite')
  })
})

describe('l’ordre', () => {
  it('place les alertes avant le reste', () => {
    const m = bandeau(n('a.md', `type: action\nstatut: a-faire\ncree: ${ilYA(200)}`), {
      entities: [],
      maintenant: MAINTENANT,
    })
    expect(m[0].ton).toBe('alerte')
    expect(m.at(-1)!.ton).not.toBe('alerte')
  })
})

describe('les captures', () => {
  it('signale une capture non triée, en alerte', () => {
    expect(cles(n('inbox/c.md', 'type: note\ntags: [capture]'))).toEqual([
      'banner.captureNonTriee',
    ])
  })
})
