import { describe, expect, it } from 'vitest'
import { replaceLinks, retarget, targetsEntity } from './rename'
import type { Action, Meeting } from './types'

describe('targetsEntity', () => {
  it('recognises a link with or without its extension', () => {
    expect(targetsEntity('notes/a', 'notes/a.md')).toBe(true)
    expect(targetsEntity('notes/a.md', 'notes/a.md')).toBe(true)
  })

  it('does not confuse two neighbouring paths', () => {
    expect(targetsEntity('notes/ab', 'notes/a.md')).toBe(false)
  })
})

describe('replaceLinks', () => {
  const ancien = 'notes/ancien.md'
  const fresh = 'archive/nouveau.md'

  it('rewrites a plain link without adding an extension', () => {
    expect(replaceLinks('Voir [[notes/ancien]].', ancien, fresh)).toBe(
      'Voir [[archive/nouveau]].',
    )
  })

  it('keeps the extension when the link carried one', () => {
    expect(replaceLinks('[[notes/ancien.md]]', ancien, fresh)).toBe(
      '[[archive/nouveau.md]]',
    )
  })

  it('keeps the alias, which belongs to whoever wrote the link', () => {
    expect(replaceLinks('[[notes/ancien|mon texte]]', ancien, fresh)).toBe(
      '[[archive/nouveau|mon texte]]',
    )
  })

  it('keeps the anchor', () => {
    expect(replaceLinks('[[notes/ancien#section]]', ancien, fresh)).toBe(
      '[[archive/nouveau#section]]',
    )
  })

  it('keeps anchor and alias together', () => {
    expect(replaceLinks('[[notes/ancien#s|texte]]', ancien, fresh)).toBe(
      '[[archive/nouveau#s|texte]]',
    )
  })

  it('leaves links to other notes untouched', () => {
    const c = '[[notes/autre]] et [[notes/ancien]]'
    expect(replaceLinks(c, ancien, fresh)).toBe('[[notes/autre]] et [[archive/nouveau]]')
  })

  it('rewrites every occurrence', () => {
    const c = '[[notes/ancien]] puis [[notes/ancien|bis]]'
    expect(replaceLinks(c, ancien, fresh)).toBe(
      '[[archive/nouveau]] puis [[archive/nouveau|bis]]',
    )
  })
})

/* ------------------------------------------------- the fields, not the body */

const base = (id: string) => ({
  id,
  title: id,
  created: '2026-01-01',
  modified: '2026-01-01',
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

describe('retarget', () => {
  const ancien = 'projets/refonte.md'
  const fresh = 'refonte/refonte.md'

  it('follows a project that moved', () => {
    const moved = retarget(action('actions/a.md', { project: ancien }), ancien, fresh)
    expect(moved?.project).toBe(fresh)
  })

  it('returns null when nothing pointed there, so nothing is rewritten', () => {
    expect(
      retarget(action('actions/a.md', { project: 'projets/autre.md' }), ancien, fresh),
    ).toBeNull()
    expect(retarget(action('actions/a.md'), ancien, fresh)).toBeNull()
  })

  it('keeps the extension as the field carried it', () => {
    const sans = retarget(
      action('actions/a.md', { project: 'projets/refonte' }),
      ancien,
      fresh,
    )
    expect(sans?.project).toBe('refonte/refonte')
  })

  it('follows the meeting an action came out of', () => {
    const moved = retarget(
      action('actions/a.md', { origin: 'reunion', meeting: 'reunions/r.md' }),
      'reunions/r.md',
      'archive/r.md',
    )
    expect(moved?.meeting).toBe('archive/r.md')
  })

  it('follows a project inside a meeting list, and leaves its neighbours alone', () => {
    const meeting: Meeting = {
      ...base('reunions/r.md'),
      type: 'reunion',
      date: '2026-01-01',
      participants: ['personnes/ana.md'],
      projects: ['projets/autre.md', ancien],
    }
    const moved = retarget(meeting, ancien, fresh)
    expect(moved?.projects).toEqual(['projets/autre.md', fresh])
    expect(moved?.participants).toEqual(['personnes/ana.md'])
  })

  it('follows a person a meeting lists', () => {
    const meeting: Meeting = {
      ...base('reunions/r.md'),
      type: 'reunion',
      date: '2026-01-01',
      participants: ['personnes/ana.md'],
      projects: [],
    }
    const moved = retarget(meeting, 'personnes/ana.md', 'equipe/ana.md')
    expect(moved?.participants).toEqual(['equipe/ana.md'])
  })

  it('does not touch attendDe, which is free text and not a reference', () => {
    const a = action('actions/a.md', { status: 'en-attente', attendDe: ancien })
    expect(retarget(a, ancien, fresh)).toBeNull()
  })
})
