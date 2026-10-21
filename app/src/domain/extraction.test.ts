import { describe, expect, it } from 'vitest'
import { normaliser, versMarkdown } from './extraction'

const brut = {
  resume: '  Cadrage du projet.  ',
  participants: ['Alice', '  ', 'Bob'],
  actions: [
    { title: 'Installer BlackHole', due: '2026-11-01', assigneA: 'Alice' },
    { title: 'Relire la spec', due: '', assigneA: '' },
    { title: '   ', due: '', assigneA: '' },
  ],
  decisions: [
    { title: 'Pas de React', context: 'Excalidraw est React', choice: 'Ouverture native', consequences: '' },
  ],
}

describe('normaliser', () => {
  it('convertit les chaînes vides en absence', () => {
    // Le modèle est contraint de toujours produire le champ ; en aval, une
    // échéance vide doit redevenir une absence.
    const e = normaliser(brut)
    expect(e.actions[1]).toEqual({ title: 'Relire la spec', due: undefined, assigneA: undefined })
  })

  it('écarte les entrées sans titre et les participants vides', () => {
    const e = normaliser(brut)
    expect(e.actions).toHaveLength(2)
    expect(e.participants).toEqual(['Alice', 'Bob'])
  })

  it('rejette une réponse hors schéma plutôt que de la rafistoler', () => {
    // Un petit modèle local produit souvent du JSON approximatif : mieux vaut
    // un échec net qu'une action inventée.
    expect(() => normaliser({ resume: 'x' })).toThrow()
    expect(() => normaliser({ ...brut, actions: 'aucune' })).toThrow()
  })
})

describe('versMarkdown', () => {
  it('rend les actions en cases à cocher avec responsable et échéance', () => {
    const md = versMarkdown(normaliser(brut))
    expect(md).toContain('- [ ] Installer BlackHole — *Alice · 2026-11-01*')
    expect(md).toContain('- [ ] Relire la spec')
    expect(md).not.toContain('Relire la spec —')
  })

  it('omet les sections vides', () => {
    const md = versMarkdown(normaliser({ ...brut, actions: [], decisions: [] }))
    expect(md).not.toContain('### Actions')
    expect(md).not.toContain('### Décisions')
    expect(md).toContain('### Résumé')
  })
})
