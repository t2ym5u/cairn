import { describe, expect, it } from 'vitest'
import { toEntity } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { banner } from './banner'

const MAINTENANT = Date.parse('2026-10-27T12:00:00Z')
const ilYA = (j: number) =>
  new Date(MAINTENANT - j * 86_400_000).toISOString().slice(0, 10)

const n = (id: string, front: string): Entity =>
  toEntity(id, `---\n${front}\n---\n`, '2026-01-01')

const cles = (e: Entity, autres: Entity[] = []) =>
  banner(e, { entities: [e, ...autres], maintenant: MAINTENANT }).map((m) => m.cle)

describe('le silence', () => {
  /**
   * The rule that decides whether the thing works at all: a banner that always
   * shows something becomes wallpaper within a week.
   */
  it('says nothing about a healthy action', () => {
    expect(
      cles(
        n(
          'a.md',
          `type: action\nstatut: a-faire\necheance: ${ilYA(-5)}\nprojet: p.md\ncree: ${ilYA(3)}`,
        ),
      ),
    ).toEqual([])
  })

  it('says nothing about an attached note', () => {
    expect(cles(n('x.md', 'type: note\nprojet: p.md'))).toEqual([])
  })
})

describe('les actions', () => {
  it('says how long it has been waiting, and on whom', () => {
    const m = banner(
      n(
        'a.md',
        `type: action\nstatut: en-attente\nattendDe: Marie\nmodifie: ${ilYA(12)}\nprojet: p.md`,
      ),
      { entities: [], maintenant: MAINTENANT },
    )
    expect(m[0]).toMatchObject({ cle: 'banner.attendDepuis', ton: 'information' })
    expect(m[0].params).toEqual({ qui: 'Marie', n: 12 })
  })

  it('flags the delay, and that is an alert', () => {
    const m = banner(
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

  it('stays quiet about a closed action going stale', () => {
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

  it('returns the progress and what is waiting', () => {
    const m = banner(n('p.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(1)}`), {
      entities: actions,
      maintenant: MAINTENANT,
    })
    expect(m.map((x) => x.cle)).toEqual(['banner.projetEnAttente', 'banner.avancement'])
    expect(m.find((x) => x.cle === 'banner.avancement')!.params).toEqual({
      faites: 1,
      total: 3,
    })
  })

  /** An active project with no action at all is an intention, not a project. */
  it('alerts on a project with not one action', () => {
    expect(cles(n('p.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(1)}`))).toEqual([
      'banner.aucuneAction',
    ])
  })

  it('signale un projet actif qui dort', () => {
    expect(
      cles(n('p.md', `type: projet\nstatut: actif\nmodifie: ${ilYA(90)}`), actions),
    ).toContain('banner.dort')
  })

  it('does not hold its sleep against a paused project', () => {
    expect(
      cles(n('p.md', `type: projet\nstatut: en-pause\nmodifie: ${ilYA(90)}`), actions),
    ).not.toContain('banner.dort')
  })
})

describe('meetings', () => {
  it('says what came out of it', () => {
    const m = banner(n('r.md', 'type: reunion\ndate: 2026-10-01'), {
      entities: [n('a.md', 'type: action\nstatut: a-faire\nreunion: r.md\nprojet: p.md')],
      maintenant: MAINTENANT,
    })
    expect(m[0]).toMatchObject({ cle: 'banner.actionsNees' })
    expect(m[0].params.n).toBe(1)
  })

  /** A meeting nothing came out of is the question the tool should ask. */
  it('says so too when nothing came out of it', () => {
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
    const m = banner(n('a.md', `type: action\nstatut: a-faire\ncree: ${ilYA(200)}`), {
      entities: [],
      maintenant: MAINTENANT,
    })
    expect(m[0].ton).toBe('alerte')
    expect(m.at(-1)!.ton).not.toBe('alerte')
  })
})

describe('les captures', () => {
  it('flags an untriaged capture, as an alert', () => {
    expect(cles(n('inbox/c.md', 'type: note\ntags: [capture]'))).toEqual([
      'banner.captureNonTriee',
    ])
  })
})
