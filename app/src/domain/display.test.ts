import { describe, expect, it } from 'vitest'
import { formaterChamp } from './display'

describe('formaterChamp', () => {
  it('ne produit jamais « [object Object] »', () => {
    // The original bug: milestones is an array of objects, and Array.join()
    // rendait « [object Object], [object Object] ».
    const milestones = [
      { title: 'Couche de ports', reached: true },
      { title: 'Lecture du coffre', reached: false },
    ]
    const rows = formaterChamp(milestones)
    expect(rows).toEqual([
      { text: 'Couche de ports', reached: true },
      { text: 'Lecture du coffre', reached: false },
    ])
    expect(JSON.stringify(rows)).not.toContain('object Object')
  })

  it('expose les champs annexes d\'un jalon', () => {
    const jalon = [{ title: 'Recette', due: '2026-12-01', reached: false }]

    // Sans traducteur, la clé passe telle quelle : le domaine ne connaît
    // aucune langue, et c'est ce qui le garde testable sans catalogue.
    expect(formaterChamp(jalon)[0].text).toBe('Recette · field.due 2026-12-01')

    // Avec traducteur, aucun nom de champ du code n'atteint l'interface.
    const t = (c: string) => ({ 'field.due': 'échéance' })[c] ?? c
    expect(formaterChamp(jalon, t)[0].text).toBe('Recette · échéance 2026-12-01')
  })

  it('joint les tableaux de valeurs simples sur une ligne', () => {
    expect(formaterChamp(['outil', 'perso'])).toEqual([{ text: 'outil, perso' }])
  })

  it('rend un tableau vide comme aucune ligne', () => {
    expect(formaterChamp([])).toEqual([])
  })

  it('traduit les booléens', () => {
    expect(formaterChamp(true)).toEqual([{ text: 'oui' }])
  })

  it('aplatit un objet simple', () => {
    expect(formaterChamp({ champ: 'cree', valeur: '2026-01-01' })[0].text).toBe(
      'champ cree · valeur 2026-01-01',
    )
  })
})
