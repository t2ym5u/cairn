import { describe, expect, it } from 'vitest'
import { formaterChamp } from './affichage'

describe('formaterChamp', () => {
  it('ne produit jamais « [object Object] »', () => {
    // Le bug d'origine : jalons est un tableau d'objets, et Array.join()
    // rendait « [object Object], [object Object] ».
    const milestones = [
      { title: 'Couche de ports', reached: true },
      { title: 'Lecture du coffre', reached: false },
    ]
    const lignes = formaterChamp(milestones)
    expect(lignes).toEqual([
      { texte: 'Couche de ports', reached: true },
      { texte: 'Lecture du coffre', reached: false },
    ])
    expect(JSON.stringify(lignes)).not.toContain('object Object')
  })

  it('expose les champs annexes d\'un jalon', () => {
    const [l] = formaterChamp([{ title: 'Recette', due: '2026-12-01', reached: false }])
    expect(l.texte).toBe('Recette · échéance 2026-12-01')
  })

  it('joint les tableaux de valeurs simples sur une ligne', () => {
    expect(formaterChamp(['outil', 'perso'])).toEqual([{ texte: 'outil, perso' }])
  })

  it('rend un tableau vide comme aucune ligne', () => {
    expect(formaterChamp([])).toEqual([])
  })

  it('traduit les booléens', () => {
    expect(formaterChamp(true)).toEqual([{ texte: 'oui' }])
  })

  it('aplatit un objet simple', () => {
    expect(formaterChamp({ champ: 'cree', valeur: '2026-01-01' })[0].texte).toBe(
      'champ cree · valeur 2026-01-01',
    )
  })
})
