import { describe, expect, it } from 'vitest'
import { versEntite } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { resoudreBlocs } from './resolve'

const n = (id: string, front: string): Entity =>
  versEntite(id, `---\n${front}\n---\n`, '2026-01-01')

const actions = [
  n('a.md', 'type: action\ntitre: Relancer\nstatut: a-faire\necheance: 2026-03-01'),
  n('b.md', 'type: action\ntitre: Relire\nstatut: en-cours'),
]

const resolveur = {
  chercher: async () => actions.map((entity) => ({ entity })),
  agreger: async () => [
    { key: 'a-faire', value: 1 },
    { key: 'en-cours', value: 1 },
  ],
}

const BLOC = ['```hub', 'titre: Actions', 'vue: table', 'types: [action]', '```'].join(
  '\n',
)

describe('resoudreBlocs', () => {
  it('remplace la requête par son résultat, en tableau Markdown', async () => {
    const out = await resoudreBlocs(`avant\n\n${BLOC}\n\naprès\n`, resolveur)
    expect(out).toContain('**Actions**')
    expect(out).toContain('| titre | statut | echeance |')
    expect(out).toContain('| Relancer | a-faire | 2026-03-01 |')
    // Une valeur absente se voit, plutôt que de laisser une cellule béante.
    expect(out).toContain('| Relire | en-cours | — |')
  })

  it('garde ce qui entoure le bloc', async () => {
    const out = await resoudreBlocs(`avant\n\n${BLOC}\n\naprès\n`, resolveur)
    expect(out.startsWith('avant')).toBe(true)
    expect(out.trimEnd().endsWith('après')).toBe(true)
  })

  it('rend une liste pour un agrégat : deux colonnes se lisent mieux ainsi', async () => {
    const agrege = [
      '```hub',
      'vue: barres',
      'types: [action]',
      'grouperPar: statut',
      '```',
    ].join('\n')
    const out = await resoudreBlocs(agrege, resolveur)
    expect(out).toContain('- a-faire : 1')
    expect(out).toContain('- en-cours : 1')
  })

  /**
   * Un document qui perd silencieusement un tableau que son auteur attendait
   * est pire qu'un document où l'erreur se voit.
   */
  it('laisse en l’état un bloc illisible, plutôt que de l’escamoter', async () => {
    const casse = '```hub\nvue: inexistante\n```'
    expect(await resoudreBlocs(casse, resolveur)).toBe(casse)
  })

  it('ne touche pas à une note sans bloc', async () => {
    const md = '# Titre\n\ndu texte\n'
    expect(await resoudreBlocs(md, resolveur)).toBe(md)
  })

  it('traite plusieurs blocs dans la même note', async () => {
    const out = await resoudreBlocs(`${BLOC}\n\ntexte\n\n${BLOC}\n`, resolveur)
    expect(out.match(/\*\*Actions\*\*/g)).toHaveLength(2)
  })

  it('échappe une barre verticale, qui casserait le tableau', async () => {
    const avecBarre = {
      ...resolveur,
      chercher: async () => [{ entity: n('x.md', 'type: action\ntitre: "a | b"') }],
    }
    expect(await resoudreBlocs(BLOC, avecBarre)).toContain('a \\| b')
  })
})
