import { describe, expect, it } from 'vitest'
import { intentionDuClic, type Clic } from './preview-click'

const clic = (p: Partial<Clic> = {}): Clic => ({
  surCase: false,
  surLien: false,
  dansTache: false,
  selection: false,
  ...p,
})

describe('intentionDuClic', () => {
  it('claims nothing when the click aims at nothing in particular', () => {
    expect(intentionDuClic(clic())).toBeNull()
  })

  it('ticks by clicking anywhere on the task’s line', () => {
    expect(intentionDuClic(clic({ dansTache: true }))).toBe('tache')
  })

  /*
   * The ordering is the whole rule: a link in a task's text must keep leading
   * somewhere, not tick the task.
   */
  it('lets the link win over the line', () => {
    expect(intentionDuClic(clic({ dansTache: true, surLien: true }))).toBe('lien')
  })

  it('lets the box win over everything else', () => {
    expect(intentionDuClic(clic({ surCase: true, surLien: true, dansTache: true }))).toBe(
      'case',
    )
  })

  it('does not tick when a text selection is released', () => {
    expect(intentionDuClic(clic({ dansTache: true, selection: true }))).toBeNull()
  })

  /*
   * The selection only protects the line: releasing on the box itself, or on
   * a link, is still a deliberate aim.
   */
  it('does not let a selection disarm the box or the link', () => {
    expect(intentionDuClic(clic({ surCase: true, selection: true }))).toBe('case')
    expect(intentionDuClic(clic({ surLien: true, selection: true }))).toBe('lien')
  })
})
