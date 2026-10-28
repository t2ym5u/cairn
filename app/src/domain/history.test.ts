import { describe, expect, it } from 'vitest'
import type { MainView } from './views'
import {
  at,
  back,
  canGoBack,
  canGoForward,
  forget,
  forward,
  go,
  renameIn,
  start,
  type Trail,
} from './history'

const view = (v: MainView) => ({ kind: 'view', view: v }) as const
const note = (id: string) => ({ kind: 'note', id }) as const

/** « Tableau → une note → Revue », the movement the trail exists for. */
const trail = (): Trail =>
  go(go(start(view('tableau')), note('actions/a.md')), view('review'))

describe('le fil', () => {
  it('starts where one is, with nowhere to go', () => {
    const t = start(view('tableau'))
    expect(canGoBack(t)).toBe(false)
    expect(canGoForward(t)).toBe(false)
  })

  it('goes back through views and notes alike', () => {
    const t = back(trail())
    expect(at(t)).toEqual(note('actions/a.md'))
    expect(at(back(t))).toEqual(view('tableau'))
  })

  it('goes forward again, and no further', () => {
    const t = forward(back(back(trail())))
    expect(at(t)).toEqual(note('actions/a.md'))
    expect(at(forward(forward(forward(t))))).toEqual(view('review'))
  })

  it('does not record arriving where one already is', () => {
    const t = trail()
    expect(go(t, view('review'))).toBe(t)
  })

  /** As in a browser: leaving on another path abandons the one not taken. */
  it('drops what was ahead when one leaves on another path', () => {
    // Standing on the note, « Revue » ahead; leaving for the agenda loses it.
    const t = go(back(trail()), view('agenda'))
    expect(canGoForward(t)).toBe(false)
    expect(t.places).toEqual([view('tableau'), note('actions/a.md'), view('agenda')])
  })
})

describe('forget', () => {
  it('removes a deleted note and keeps the trail walkable', () => {
    const t = forget(trail(), 'actions/a.md')
    expect(t.places).toEqual([view('tableau'), view('review')])
    expect(at(t)).toEqual(view('review'))
    expect(at(back(t))).toEqual(view('tableau'))
  })

  it('leaves a trail that names something else untouched', () => {
    const t = trail()
    expect(forget(t, 'notes/autre.md')).toBe(t)
  })

  it('never empties itself', () => {
    const t = forget(start(note('x.md')), 'x.md')
    expect(at(t)).toEqual(view('tableau'))
  })

  it('keeps one where one stands when what is dropped was behind', () => {
    // Standing on « Revue », with the deleted note two steps back.
    const t = forget(trail(), 'actions/a.md')
    expect(at(t)).toEqual(view('review'))
    expect(canGoForward(t)).toBe(false)
  })
})

describe('renameIn', () => {
  it('follows a note that changed path', () => {
    const t = renameIn(trail(), 'actions/a.md', 'archive/a.md')
    expect(t.places).toEqual([view('tableau'), note('archive/a.md'), view('review')])
    expect(t.i).toBe(2)
  })

  it('leaves a trail that never saw it untouched', () => {
    const t = trail()
    expect(renameIn(t, 'notes/autre.md', 'x.md')).toBe(t)
  })
})
