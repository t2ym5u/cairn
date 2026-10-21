import { describe, expect, it } from 'vitest'
import { analyserBloc, ErreurBloc } from './hub'

const analyser = (y: string) => analyserBloc(y)

describe('analyserBloc', () => {
  it('rend la vue table par défaut', () => {
    expect(analyser('types: [action]').vue).toBe('table')
  })

  it('accepte une chaîne là où une liste est attendue', () => {
    expect(analyser('types: action').critere).toMatchObject({ types: ['action'] })
  })

  it('rejette une clé inconnue plutôt que de l\'ignorer', () => {
    // Une faute de frappe doit se voir, pas produire un résultat silencieusement faux.
    expect(() => analyser('limites: 5')).toThrow(/Clé inconnue/)
  })

  it('rejette un type d\'entité inconnu', () => {
    expect(() => analyser('types: [tache]')).toThrow(/Type inconnu/)
  })

  it('rejette un champ hors de la liste fermée', () => {
    expect(() => analyser('trier: [{champ: contenu, sens: asc}]')).toThrow(/champ inconnu/)
    expect(() => analyser('grouperPar: donnees')).toThrow(/champ inconnu/)
    expect(() => analyser('colonnes: [id]')).toThrow(/champ inconnu/)
  })

  it('rejette un sens de tri invalide', () => {
    expect(() => analyser('trier: [{champ: cree, sens: haut}]')).toThrow(/asc ou desc/)
  })

  it('exige grouperPar pour la vue barres', () => {
    expect(() => analyser('vue: barres')).toThrow(/exige « grouperPar »/)
  })

  it('exige « sur » pour tout agrégat autre que compte', () => {
    expect(() => analyser('grouperPar: projet\nagregat: somme')).toThrow(/exige un champ/)
    expect(analyser('grouperPar: projet').critere).toMatchObject({ agregat: 'compte' })
  })

  it('rejette une limite non entière', () => {
    expect(() => analyser('limite: 0')).toThrow(/entier positif/)
    expect(() => analyser('limite: abc')).toThrow(/entier positif/)
  })

  it('signale un YAML invalide avec un message affichable', () => {
    expect(() => analyser('titre: [non fermé')).toThrow(ErreurBloc)
  })

  it('rejette autre chose qu\'un objet', () => {
    expect(() => analyser('- a\n- b')).toThrow(/objet YAML/)
  })

  it('compose un critère agrégé complet', () => {
    const b = analyser(`
titre: Actions par statut
vue: barres
types: [action]
grouperPar: statut
depuis: {champ: cree, valeur: 2026-01-01}
`)
    expect(b.title).toBe('Actions par statut')
    expect(b.critere).toMatchObject({
      types: ['action'],
      grouperPar: 'statut',
      agregat: 'compte',
      depuis: { champ: 'cree', valeur: '2026-01-01' },
    })
  })
})
