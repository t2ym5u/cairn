import { describe, expect, it } from 'vitest'
import { actionBody, fromDrafts, normaliseTitle, propose } from './entities'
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

describe('normaliseTitle', () => {
  it('ignores case, accents and punctuation', () => {
    expect(normaliseTitle('Relire la Spéc !')).toBe(normaliseTitle('relire la spec'))
  })
})

describe('propose', () => {
  it('drops entries with no title', () => {
    expect(propose(extraction, meeting, [])).toHaveLength(3)
  })

  it('returns actions, then decisions', () => {
    expect(propose(extraction, meeting, []).map((e) => e.genre)).toEqual([
      'action',
      'action',
      'decision',
    ])
  })

  it('marks what already exists without hiding it', () => {
    // Replaying an extraction must neither duplicate silently nor hide what the
    // model found.
    const vault = [action('Installer blackhole', { meeting: meeting.id })]
    const p = propose(extraction, meeting, vault)
    expect(p).toHaveLength(3)
    expect(p[0].already).toBe(true)
    expect(p[1].already).toBe(false)
  })

  it('does not confuse an action from another meeting', () => {
    const vault = [action('Installer BlackHole', { meeting: 'reunions/autre.md' })]
    expect(propose(extraction, meeting, vault)[0].already).toBe(false)
  })

  it('spots an already created decision too', () => {
    const vault = [decision('pas de react', { meeting: meeting.id })]
    expect(propose(extraction, meeting, vault)[2].already).toBe(true)
  })

  it('carries the due date and the owner over', () => {
    const [a] = propose(extraction, meeting, [])
    expect(a).toMatchObject({ due: '2026-11-01', assigneA: 'Alice' })
  })
})

describe('actionBody', () => {
  it('points back at the meeting with a wikilink', () => {
    const [a] = propose(extraction, meeting, [])
    expect(actionBody(a as never, meeting)).toContain('[[reunions/cadrage]]')
  })

  it('mentions the owner as text, not as a field', () => {
    const [a] = propose(extraction, meeting, [])
    expect(actionBody(a as never, meeting)).toContain('Assigné à : Alice')
  })

  it('omits the line when nobody is assigned', () => {
    const [, b] = propose(extraction, meeting, [])
    expect(actionBody(b as never, meeting)).not.toContain('Assigné à')
  })
})

describe('fromDrafts', () => {
  const linked: Meeting = { ...meeting, projects: ['projets/refonte.md'] }

  it('builds actions and decisions pointing back to the meeting and its project', () => {
    const [action, decision] = fromDrafts(
      linked,
      [
        { genre: 'action', title: 'Envoyer le devis', due: '2026-10-30', already: false },
        {
          genre: 'decision',
          title: 'Rester sur Postgres',
          context: 'c',
          choice: 'Postgres',
          consequences: 'q',
          already: false,
        },
      ],
      [],
    ) as [Action, Decision]
    expect(action).toMatchObject({
      type: 'action',
      status: 'a-faire',
      origin: 'reunion',
      meeting: linked.id,
      project: 'projets/refonte.md',
      due: '2026-10-30',
    })
    expect(decision).toMatchObject({
      type: 'decision',
      date: linked.date,
      meeting: linked.id,
      project: 'projets/refonte.md',
      choice: 'Postgres',
    })
  })

  it('never gives two drafts, or an existing note, the same file', () => {
    const drafts = [
      { genre: 'action' as const, title: 'Relancer', already: false },
      { genre: 'action' as const, title: 'Relancer', already: false },
    ]
    const ids = fromDrafts(linked, drafts, ['actions/relancer.md']).map((e) => e.id)
    expect(ids).toEqual(['actions/relancer-2.md', 'actions/relancer-3.md'])
  })
})
