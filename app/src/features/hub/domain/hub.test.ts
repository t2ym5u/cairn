import { describe, expect, it } from 'vitest'
import { BlockError, isAggregate } from '../../../domain/criterion'
import { parseBlock } from './hub'

const parse = (y: string) => parseBlock(y)

describe('parseBlock', () => {
  it('returns the table view by default', () => {
    expect(parse('types: [action]').view).toBe('table')
  })

  it('accepts a string where a list is expected', () => {
    expect(parse('types: action').criterion).toMatchObject({ types: ['action'] })
  })

  it('rejects an unknown key rather than ignoring it', () => {
    // A typo must be visible, not produce a silently wrong result.
    expect(() => parse('limites: 5')).toThrow(/Clé inconnue/)
  })

  it('rejects an unknown entity type', () => {
    expect(() => parse('types: [tache]')).toThrow(/Type inconnu/)
  })

  it('rejects a field outside the closed list', () => {
    expect(() => parse('trier: [{champ: contenu, sens: asc}]')).toThrow(/champ inconnu/)
    expect(() => parse('grouperPar: donnees')).toThrow(/champ inconnu/)
    expect(() => parse('colonnes: [id]')).toThrow(/champ inconnu/)
  })

  it('rejects an invalid sort direction', () => {
    expect(() => parse('trier: [{champ: cree, sens: haut}]')).toThrow(/asc ou desc/)
  })

  it('requires grouperPar for the bars view', () => {
    expect(() => parse('vue: barres')).toThrow(/exige « grouperPar »/)
  })

  it('requires « sur » for every aggregate but compte', () => {
    expect(() => parse('grouperPar: projet\nagregat: somme')).toThrow(/exige un champ/)
    expect(parse('grouperPar: projet').criterion).toMatchObject({ agregat: 'compte' })
  })

  it('rejects a non-integer limit', () => {
    expect(() => parse('limite: 0')).toThrow(/integer positif/)
    expect(() => parse('limite: abc')).toThrow(/integer positif/)
  })

  it('reports invalid YAML with a displayable message', () => {
    expect(() => parse('titre: [non fermé')).toThrow(BlockError)
  })

  it('rejects anything that is not an object', () => {
    expect(() => parse('- a\n- b')).toThrow(/objet YAML/)
  })

  it('composes a complete aggregate criterion', () => {
    const b = parse(`
titre: Actions par statut
vue: barres
types: [action]
grouperPar: statut
depuis: {champ: cree, valeur: 2026-01-01}
`)
    expect(b.title).toBe('Actions par statut')
    expect(b.criterion).toMatchObject({
      types: ['action'],
      grouperPar: 'statut',
      agregat: 'compte',
      depuis: { field: 'cree', value: '2026-01-01' },
    })
  })
})

describe('the gantt view', () => {
  it('is accepted like the others', () => {
    const b = parseBlock('titre: Planning\nvue: gantt\ntypes: [projet]')
    expect(b.view).toBe('gantt')
  })

  it('is not an aggregate view: it works on entities', () => {
    const b = parseBlock('vue: gantt\ntypes: [projet]')
    expect(isAggregate(b.criterion)).toBe(false)
  })
})

describe('the layout views', () => {
  for (const vue of ['calendrier', 'kanban', 'chronologie'] as const) {
    it(`accepte « ${vue} » et la laisse travailler sur des entités`, () => {
      const b = parseBlock(`vue: ${vue}\ntypes: [action]`)
      expect(b.view).toBe(vue)
      expect(isAggregate(b.criterion)).toBe(false)
    })
  }

  // `colonnesPar` stays in the query vocabulary, like `colonnes`: it is what
  // the user types, and the translation to the entity field happens on read,
  // through `readField`.
  it('gives the kanban status as its default column', () => {
    expect(parseBlock('vue: kanban\ntypes: [action]').colonnesPar).toBe('statut')
  })

  it('accepts another column field, and refuses an unknown one', () => {
    expect(parseBlock('vue: kanban\ncolonnesPar: projet').colonnesPar).toBe('projet')
    expect(() => parseBlock('vue: kanban\ncolonnesPar: inconnu')).toThrow(BlockError)
  })

  it('sets `colonnesPar` on the kanban only', () => {
    expect(parseBlock('vue: table\ntypes: [action]').colonnesPar).toBeUndefined()
  })
})

describe('the filters that read a plain field', () => {
  /**
   * The defect that made a `hub` block lie.
   *
   * `CRITERION_KEYS` accepted `texte`, so the block parsed without a word of
   * protest — and `buildCriterion` looked for `textOf`, a key no block has
   * ever contained. The filter was taken in and thrown away.
   */
  it('read « texte », which is what one writes in a block', () => {
    expect(parseBlock('texte: réunion')).toMatchObject({
      criterion: { text: 'réunion' },
    })
  })

  it('read « contexte », so a block can ask about one application', () => {
    // 320 notes of the work vault carry `domaine:`; until now a block could
    // group by it but not filter on it.
    expect(parseBlock('contexte: ors')).toMatchObject({
      criterion: { context: 'ors' },
    })
  })

  it('read « sans », for what lacks a subject or a due date', () => {
    expect(parseBlock('sans: projet')).toMatchObject({ criterion: { sans: ['projet'] } })
    expect(parseBlock('sans: [projet, echeance]')).toMatchObject({
      criterion: { sans: ['projet', 'echeance'] },
    })
    expect(() => parseBlock('sans: statut')).toThrow(/statut/)
  })

  it('still refuse a key nobody defined', () => {
    expect(() => parseBlock('domaine: ors')).toThrow(/domaine/)
  })
})
