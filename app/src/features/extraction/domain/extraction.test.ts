import { describe, expect, it } from 'vitest'
import { normalise, versMarkdown } from './extraction'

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

describe('normaliser', () => {
  it('convertit les chaînes vides en absence', () => {
    // The model is forced to always emit the field; downstream, an empty due
    // date must become an absence again.
    const e = normalise(raw)
    expect(e.actions[1]).toEqual({
      title: 'Relire la spec',
      due: undefined,
      assigneA: undefined,
    })
  })

  it('écarte les entrées sans titre et les participants vides', () => {
    const e = normalise(raw)
    expect(e.actions).toHaveLength(2)
    expect(e.participants).toEqual(['Alice', 'Bob'])
  })

  it('rejette une réponse hors schéma plutôt que de la rafistoler', () => {
    // A small local model often produces loose JSON: a clean failure beats an
    // invented action.
    expect(() => normalise({ resume: 'x' })).toThrow()
    expect(() => normalise({ ...raw, actions: 'aucune' })).toThrow()
  })
})

describe('versMarkdown', () => {
  it('rend les actions en cases à cocher avec responsable et échéance', () => {
    const md = versMarkdown(normalise(raw))
    expect(md).toContain('- [ ] Installer BlackHole — *Alice · 2026-11-01*')
    expect(md).toContain('- [ ] Relire la spec')
    expect(md).not.toContain('Relire la spec —')
  })

  it('omet les sections vides', () => {
    const md = versMarkdown(normalise({ ...raw, actions: [], decisions: [] }))
    expect(md).not.toContain('### Actions')
    expect(md).not.toContain('### Décisions')
    expect(md).toContain('### Résumé')
  })
})
