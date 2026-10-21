import { describe, expect, it } from 'vitest'
import { analyserBloc, ErreurBloc, estAgrege } from './hub'

const parse = (y: string) => analyserBloc(y)

describe('analyserBloc', () => {
  it('rend la vue table par défaut', () => {
    expect(parse('types: [action]').view).toBe('table')
  })

  it('accepte une chaîne là où une liste est attendue', () => {
    expect(parse('types: action').critere).toMatchObject({ types: ['action'] })
  })

  it('rejette une clé inconnue plutôt que de l\'ignorer', () => {
    // A typo must be visible, not produce a silently wrong result.
    expect(() => parse('limites: 5')).toThrow(/Clé inconnue/)
  })

  it('rejette un type d\'entité inconnu', () => {
    expect(() => parse('types: [tache]')).toThrow(/Type inconnu/)
  })

  it('rejette un champ hors de la liste fermée', () => {
    expect(() => parse('trier: [{champ: contenu, sens: asc}]')).toThrow(/champ inconnu/)
    expect(() => parse('grouperPar: donnees')).toThrow(/champ inconnu/)
    expect(() => parse('colonnes: [id]')).toThrow(/champ inconnu/)
  })

  it('rejette un sens de tri invalide', () => {
    expect(() => parse('trier: [{champ: cree, sens: haut}]')).toThrow(/asc ou desc/)
  })

  it('exige grouperPar pour la vue barres', () => {
    expect(() => parse('vue: barres')).toThrow(/exige « grouperPar »/)
  })

  it('exige « sur » pour tout agrégat autre que compte', () => {
    expect(() => parse('grouperPar: projet\nagregat: somme')).toThrow(/exige un champ/)
    expect(parse('grouperPar: projet').critere).toMatchObject({ agregat: 'compte' })
  })

  it('rejette une limite non entière', () => {
    expect(() => parse('limite: 0')).toThrow(/entier positif/)
    expect(() => parse('limite: abc')).toThrow(/entier positif/)
  })

  it('signale un YAML invalide avec un message affichable', () => {
    expect(() => parse('titre: [non fermé')).toThrow(ErreurBloc)
  })

  it('rejette autre chose qu\'un objet', () => {
    expect(() => parse('- a\n- b')).toThrow(/objet YAML/)
  })

  it('compose un critère agrégé complet', () => {
    const b = parse(`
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
      depuis: { field: 'cree', value: '2026-01-01' },
    })
  })
})

describe('la vue gantt', () => {
  it('est acceptée comme les autres', () => {
    const b = analyserBloc('titre: Planning\nvue: gantt\ntypes: [projet]')
    expect(b.view).toBe('gantt')
  })

  it("n'est pas une vue agrégée : elle travaille sur des entités", () => {
    const b = analyserBloc('vue: gantt\ntypes: [projet]')
    expect(estAgrege(b.critere)).toBe(false)
  })
})

describe('les vues de disposition', () => {
  for (const vue of ['calendrier', 'kanban', 'chronologie'] as const) {
    it(`accepte « ${vue} » et la laisse travailler sur des entités`, () => {
      const b = analyserBloc(`vue: ${vue}\ntypes: [action]`)
      expect(b.view).toBe(vue)
      expect(estAgrege(b.critere)).toBe(false)
    })
  }

  // `colonnesPar` reste dans le vocabulaire de requête, comme `colonnes` :
  // c'est ce que l'utilisateur tape, et la traduction vers le champ d'entité
  // se fait à la lecture, par `lireChamp`.
  it('donne au kanban le statut comme colonne par défaut', () => {
    expect(analyserBloc('vue: kanban\ntypes: [action]').colonnesPar).toBe('statut')
  })

  it('accepte un autre champ de colonne, et refuse un champ inconnu', () => {
    expect(analyserBloc('vue: kanban\ncolonnesPar: projet').colonnesPar).toBe('projet')
    expect(() => analyserBloc('vue: kanban\ncolonnesPar: inconnu')).toThrow(ErreurBloc)
  })

  it('ne pose `colonnesPar` que sur le kanban', () => {
    expect(analyserBloc('vue: table\ntypes: [action]').colonnesPar).toBeUndefined()
  })
})
