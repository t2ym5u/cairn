import { describe, expect, it } from 'vitest'
import { clickIntent, type Click } from './preview-click'

const clic = (p: Partial<Click> = {}): Click => ({
  onBox: false,
  onLink: false,
  inTask: false,
  selecting: false,
  ...p,
})

describe('clickIntent', () => {
  it('claims nothing when the click aims at nothing in particular', () => {
    expect(clickIntent(clic())).toBeNull()
  })

  it('ticks by clicking anywhere on the task’s line', () => {
    expect(clickIntent(clic({ inTask: true }))).toBe('task')
  })

  /*
   * The ordering is the whole rule: a link in a task's text must keep leading
   * somewhere, not tick the task.
   */
  it('lets the link win over the line', () => {
    expect(clickIntent(clic({ inTask: true, onLink: true }))).toBe('link')
  })

  it('lets the box win over everything else', () => {
    expect(clickIntent(clic({ onBox: true, onLink: true, inTask: true }))).toBe('box')
  })

  it('does not tick when a text selection is released', () => {
    expect(clickIntent(clic({ inTask: true, selecting: true }))).toBeNull()
  })

  /*
   * The selection only protects the line: releasing on the box itself, or on
   * a link, is still a deliberate aim.
   */
  it('does not let a selection disarm the box or the link', () => {
    expect(clickIntent(clic({ onBox: true, selecting: true }))).toBe('box')
    expect(clickIntent(clic({ onLink: true, selecting: true }))).toBe('link')
  })
})
