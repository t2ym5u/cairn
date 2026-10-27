import { describe, expect, it } from 'vitest'
import { versEntite } from '../../../domain/frontmatter'
import type { Entity } from '../../../domain/types'
import { construire, nomDeFichier, sommaire } from './document'

const n = (id: string, front: string, corps = ''): Entity =>
  versEntite(id, `---\n${front}\n---\n${corps}`, '2026-01-01')

const LE_27 = new Date('2026-10-27T12:00:00Z')
const BASE = { titre: 'Export', locale: 'fr' as const, maintenant: LE_27 }

describe('construire', () => {
  const notes = [
    n('a.md', 'type: action\ntitre: Relancer', 'du corps'),
    n('p.md', 'type: projet\ntitre: Refonte'),
    n('d.md', 'type: decision\ntitre: Markdown'),
  ]

  /**
   * L'appelant a déjà trié — les lignes d'un Gantt, par exemple. Retrier ici
   * écraserait silencieusement un choix délibéré.
   */
  it('respecte l’ordre donné', () => {
    expect(construire(notes, BASE).sections.map((s) => s.titre)).toEqual([
      'Relancer',
      'Refonte',
      'Markdown',
    ])
  })

  it('groupe par type dans l’ordre du produit quand on le demande', () => {
    const s = construire(notes, { ...BASE, grouper: true }).sections
    expect(s.map((x) => x.titre)).toEqual([
      'projet',
      'Refonte',
      'action',
      'Relancer',
      'decision',
      'Markdown',
    ])
    expect(s[0].niveau).toBe(1)
    expect(s[1].niveau).toBe(2)
  })

  /**
   * Un document remis à quelqu'un survit à l'état du coffre qui l'a produit.
   * Un lecteur qui ne peut pas savoir quand c'était vrai supposera que ça
   * l'est encore.
   */
  it('porte la date, et ce dont il est tiré', () => {
    const doc = construire(notes, { ...BASE, selection: 'projet Refonte' })
    expect(doc.provenance).toContain('27 octobre 2026')
    expect(doc.provenance).toContain('projet Refonte')
  })

  it('suit la langue pour la date', () => {
    expect(construire(notes, { ...BASE, locale: 'en' }).provenance).toContain('October')
  })

  it('emporte le corps des notes', () => {
    expect(construire(notes, BASE).sections[0].corps).toBe('du corps')
  })
})

describe('sommaire', () => {
  it('n’existe pas sous deux notes : ce serait du bruit', () => {
    const une = construire([n('a.md', 'type: note\ntitre: Seule')], BASE)
    expect(sommaire(une)).toEqual([])
  })

  it('apparaît dès deux notes', () => {
    const deux = construire(
      [n('a.md', 'type: note\ntitre: Une'), n('b.md', 'type: note\ntitre: Deux')],
      BASE,
    )
    expect(sommaire(deux)).toHaveLength(2)
  })
})

describe('nomDeFichier', () => {
  it('survit à tout système de fichiers', () => {
    expect(nomDeFichier('Compte rendu — réunion du 12/03', 'pdf')).toBe(
      'compte-rendu-reunion-du-12-03.pdf',
    )
  })

  it('borne la longueur', () => {
    expect(nomDeFichier('a'.repeat(200), 'docx').length).toBeLessThanOrEqual(65)
  })

  it('ne rend jamais un nom vide', () => {
    expect(nomDeFichier('???', 'pdf')).toBe('export.pdf')
  })
})
