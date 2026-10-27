import { describe, expect, it } from 'vitest'
import { corpsAction, normaliserTitre, propose } from './entities'
import type { Action, Decision, Entity, Meeting } from '../../../domain/types'
import type { Extraction } from '../../../ports'

const meeting: Meeting = {
  id: 'reunions/cadrage.md',
  type: 'reunion',
  title: 'Cadrage',
  date: '2026-10-21',
  created: '2026-10-21',
  modified: '2026-10-21',
  content: '',
  links: [],
  tags: [],
  participants: [],
  projects: [],
}

const extraction: Extraction = {
  resume: 'Résumé',
  participants: ['Alice'],
  actions: [
    { title: 'Installer BlackHole', due: '2026-11-01', assigneA: 'Alice' },
    { title: 'Relire la spec' },
    { title: '   ' },
  ],
  decisions: [
    { title: 'Pas de React', context: 'Excalidraw', choice: 'Natif', consequences: '' },
  ],
}

const action = (title: string, p: Partial<Action> = {}): Entity =>
  ({
    id: `actions/${title}.md`,
    type: 'action',
    title,
    status: 'a-faire',
    origin: 'reunion',
    created: '2026-10-21',
    modified: '2026-10-21',
    content: '',
    links: [],
    tags: [],
    ...p,
  }) as Action

const decision = (title: string, p: Partial<Decision> = {}): Entity =>
  ({
    id: `decisions/${title}.md`,
    type: 'decision',
    title,
    date: '2026-10-21',
    context: '',
    choice: '',
    consequences: '',
    created: '2026-10-21',
    modified: '2026-10-21',
    content: '',
    links: [],
    tags: [],
    ...p,
  }) as Decision

describe('normaliserTitre', () => {
  it('ignore casse, accents et ponctuation', () => {
    expect(normaliserTitre('Relire la Spéc !')).toBe(normaliserTitre('relire la spec'))
  })
})

describe('proposer', () => {
  it('écarte les entrées sans titre', () => {
    expect(propose(extraction, meeting, [])).toHaveLength(3)
  })

  it('rend actions puis décisions', () => {
    expect(propose(extraction, meeting, []).map((e) => e.genre)).toEqual([
      'action',
      'action',
      'decision',
    ])
  })

  it('marque ce qui existe déjà sans le masquer', () => {
    // Replaying an extraction must neither duplicate silently nor hide what the
    // model found.
    const vault = [action('Installer blackhole', { meeting: meeting.id })]
    const p = propose(extraction, meeting, vault)
    expect(p).toHaveLength(3)
    expect(p[0].deja).toBe(true)
    expect(p[1].deja).toBe(false)
  })

  it("ne confond pas une action d'une autre réunion", () => {
    const vault = [action('Installer BlackHole', { meeting: 'reunions/autre.md' })]
    expect(propose(extraction, meeting, vault)[0].deja).toBe(false)
  })

  it('détecte aussi une décision déjà créée', () => {
    const vault = [decision('pas de react', { meeting: meeting.id })]
    expect(propose(extraction, meeting, vault)[2].deja).toBe(true)
  })

  it('transporte échéance et responsable', () => {
    const [a] = propose(extraction, meeting, [])
    expect(a).toMatchObject({ due: '2026-11-01', assigneA: 'Alice' })
  })
})

describe('corpsAction', () => {
  it('renvoie vers la réunion par un wikilink', () => {
    const [a] = propose(extraction, meeting, [])
    expect(corpsAction(a as never, meeting)).toContain('[[reunions/cadrage]]')
  })

  it('mentionne le responsable en texte, pas en champ', () => {
    const [a] = propose(extraction, meeting, [])
    expect(corpsAction(a as never, meeting)).toContain('Assigné à : Alice')
  })

  it("omet la ligne quand personne n'est assigné", () => {
    const [, b] = propose(extraction, meeting, [])
    expect(corpsAction(b as never, meeting)).not.toContain('Assigné à')
  })
})
