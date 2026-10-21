import { describe, expect, it } from 'vitest'
import { requeteAgregation, requeteRecherche, versFts } from './sql'

describe('requeteRecherche', () => {
  it('ne joint FTS5 que si du texte est demandé', () => {
    expect(requeteRecherche({ types: ['action'] }).sql).not.toContain('entites_fts')
    expect(requeteRecherche({ texte: 'abc' }).sql).toContain('entites_fts MATCH')
  })

  it('lie toutes les valeurs du critère en paramètres', () => {
    const { sql, params } = requeteRecherche({
      types: ['action', 'note'],
      project: 'projets/p.md',
      statuts: ['a-faire'],
      limite: 10,
    })
    // Aucune valeur du critère ne doit apparaître littéralement dans le SQL.
    for (const v of ['action', 'note', 'projets/p.md', 'a-faire']) {
      expect(sql).not.toContain(v)
    }
    expect(params).toEqual(['action', 'note', 'projets/p.md', 'a-faire', 10])
  })

  it('plafonne la limite', () => {
    expect(requeteRecherche({ limite: 999_999 }).params.at(-1)).toBe(1000)
  })

  it('nie bm25 pour respecter la convention « plus haut est meilleur »', () => {
    expect(requeteRecherche({ texte: 'abc' }).sql).toContain('-bm25(entites_fts)')
  })

  it('rejette un champ de tri hors de la liste fermée', () => {
    expect(() =>
      requeteRecherche({ trier: [{ champ: 'contenu; DROP TABLE entites' as never, sens: 'asc' }] }),
    ).toThrow(/Champ inconnu/)
  })

  it('rejette un champ de borne hors de la liste fermée', () => {
    expect(() =>
      requeteRecherche({ depuis: { champ: 'e.id) --' as never, valeur: 'x' } }),
    ).toThrow(/Champ inconnu/)
  })
})

describe('requeteAgregation', () => {
  it('groupe et compte par défaut', () => {
    const { sql } = requeteAgregation({ grouperPar: 'statut' })
    expect(sql).toContain('GROUP BY e.statut')
    expect(sql).toContain('COUNT(*)')
  })

  it('exige un champ « sur » pour tout agrégat autre que compte', () => {
    expect(() => requeteAgregation({ grouperPar: 'projet', agregat: 'somme' })).toThrow(
      /exige un champ/,
    )
  })

  it('rejette un champ de groupement hors de la liste fermée', () => {
    expect(() => requeteAgregation({ grouperPar: 'donnees' as never })).toThrow(/Champ inconnu/)
  })
})

describe('grammaire de recherche', () => {
  it('combine les termes en ET, avec préfixe', () => {
    expect(versFts('reunion cadrage')).toBe('"reunion"* AND "cadrage"*')
  })

  it('traite une expression entre guillemets comme une phrase exacte', () => {
    // Pas de `*` sur une phrase : l'utilisateur demande cette suite de mots.
    expect(versFts('"compte rendu"')).toBe('"compte rendu"')
    expect(versFts('project "compte rendu"')).toBe('"projet"* AND "compte rendu"')
  })

  it('retranche les termes préfixés d\'un tiret', () => {
    expect(versFts('projet -archive')).toBe('"projet"* NOT ("archive")')
  })

  it('retranche aussi une phrase exclue', () => {
    expect(versFts('a -"vieux dossier"')).toBe('"a"* NOT ("vieux dossier")')
  })

  it('rend une requête vide quand il n\'y a que des exclusions', () => {
    // FTS5 refuse une requête purement négative, et il n'y aurait rien à
    // retrancher de toute façon.
    expect(versFts('-archive')).toBe('')
  })

  it('neutralise les opérateurs FTS5 saisis par l\'utilisateur', () => {
    expect(versFts('a OR b')).toBe('"a"* AND "OR"* AND "b"*')
    expect(versFts('x* NEAR y')).toBe('"x*"* AND "NEAR"* AND "y"*')
  })
})
