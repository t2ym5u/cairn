import { describe, expect, it } from 'vitest'
import { normalise, toMarkdown } from './extraction'

const raw = {
  resume: '  Cadrage du projet.  ',
  participants: ['Alice', '  ', 'Bob'],
  actions: [
    { title: 'Installer BlackHole', due: '2026-11-01', assigneA: 'Alice' },
    { title: 'Relire la spec', due: '', assigneA: '' },
    { title: '   ', due: '', assigneA: '' },
  ],
  decisions: [
    {
      title: 'Pas de React',
      context: 'Excalidraw est React',
      choice: 'Ouverture native',
      consequences: '',
    },
  ],
}

describe('normalise', () => {
  it('turns empty strings into absence', () => {
    // The model is forced to always emit the field; downstream, an empty due
    // date must become an absence again.
    const e = normalise(raw)
    expect(e.actions[1]).toEqual({
      title: 'Relire la spec',
      due: undefined,
      assigneA: undefined,
    })
  })

  it('drops entries with no title, and empty participants', () => {
    const e = normalise(raw)
    expect(e.actions).toHaveLength(2)
    expect(e.participants).toEqual(['Alice', 'Bob'])
  })

  it('rejects an off-schema answer rather than patching it up', () => {
    // A small local model often produces loose JSON: a clean failure beats an
    // invented action.
    expect(() => normalise({ resume: 'x' })).toThrow()
    expect(() => normalise({ ...raw, actions: 'aucune' })).toThrow()
  })
})

describe('toMarkdown', () => {
  it('renders the actions as checkboxes, with owner and due date', () => {
    const md = toMarkdown(normalise(raw))
    expect(md).toContain('- [ ] Installer BlackHole — *Alice · 2026-11-01*')
    expect(md).toContain('- [ ] Relire la spec')
    expect(md).not.toContain('Relire la spec —')
  })

  it('omits the empty sections', () => {
    const md = toMarkdown(normalise({ ...raw, actions: [], decisions: [] }))
    expect(md).not.toContain('### Actions')
    expect(md).not.toContain('### Décisions')
    expect(md).toContain('### Résumé')
  })
})
