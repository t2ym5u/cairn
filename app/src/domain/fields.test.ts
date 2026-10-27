import { CHAMPS } from '../ports'
import { versEntite, versFichier } from './frontmatter'
import { TYPES, type Entity } from './types'
import { describe, expect, it } from 'vitest'
import {
  CHAMP_VERS_CODE,
  ajouterJalon,
  champsEditables,
  inventaireDomaines,
  inventaireTags,
  lireChamp,
  majJalon,
  nettoyerJalons,
  normaliserTag,
  renommerTag,
  retirerJalon,
  trierJalons,
} from './fields'

describe('champsEditables', () => {
  it('expose les champs propres au type puis les communs', () => {
    const keys = champsEditables('action').map((c) => c.key)
    expect(keys.slice(0, 2)).toEqual(['status', 'project'])
    expect(keys).toContain('tags')
  })

  it("rend « modifie » non modifiable : il est posé à l'écriture", () => {
    const modified = champsEditables('note').find((c) => c.key === 'modified')
    expect(modified?.controle).toBe('lecture')
  })
})

describe('inventaireTags', () => {
  it('compte chaque note une seule fois par tag', () => {
    const e = [{ tags: ['perso', 'perso', 'outil'] }, { tags: ['outil'] }]
    expect(inventaireTags(e)).toEqual([
      { tag: 'outil', nombre: 2 },
      { tag: 'perso', nombre: 1 },
    ])
  })
})

describe('normaliserTag', () => {
  it('uniformise la casse, les espaces et le croisillon', () => {
    expect(normaliserTag('  #Mon Tag ')).toBe('mon-tag')
  })

  it('conserve les accents', () => {
    expect(normaliserTag('Réunion')).toBe('réunion')
  })
})

describe('renommerTag', () => {
  it('renomme', () => {
    expect(renommerTag(['a', 'b'], 'a', 'c')).toEqual(['c', 'b'])
  })

  it('fusionne sans créer de doublon', () => {
    // This is the whole point of merging: « projets » and « projet » become one tag.
    expect(renommerTag(['projet', 'projets'], 'projets', 'projet')).toEqual(['projet'])
  })

  it('supprime quand la cible est vide', () => {
    expect(renommerTag(['a', 'b'], 'a', '  ')).toEqual(['b'])
  })

  it('laisse intacte une liste sans le tag visé', () => {
    expect(renommerTag(['x'], 'a', 'b')).toEqual(['x'])
  })
})

describe('inventaireDomaines', () => {
  it('compte et classe par fréquence', () => {
    const e = [
      { area: 'interne' },
      { area: 'dev' },
      { area: 'interne' },
      { area: '  ' },
      {},
    ]
    expect(inventaireDomaines(e)).toEqual([
      { area: 'interne', nombre: 2 },
      { area: 'dev', nombre: 1 },
    ])
  })

  it('ignore les domaines vides ou absents', () => {
    expect(inventaireDomaines([{}, { area: '' }])).toEqual([])
  })
})

describe('les clés des champs éditables', () => {
  /**
   * Le garde-fou qui manquait.
   *
   * Un contrôle émet un patch appliqué à l'entité, pas au frontmatter : sa clé
   * doit donc être un champ *du code*. Écrire `titre` au lieu de `title` ne
   * casse rien de visible à la compilation — le champ s'affiche simplement
   * vide, pour toujours.
   */
  it('désignent des champs du code, pas des clés de frontmatter', () => {
    const TEMOIN: Record<string, unknown> = {
      tags: ['t'],
      participants: ['p.md'],
      projects: ['x.md'],
      milestones: [{ title: 'J', due: '2026-01-01', reached: true }],
    }

    for (const type of TYPES) {
      const base = versEntite(`${type}.md`, `---\ntype: ${type}\n---\n`, '2026-01-01')
      for (const c of champsEditables(type)) {
        if (c.controle === 'lecture') continue
        const value = TEMOIN[c.key] ?? '2026-02-03'
        const relu = versEntite(
          `${type}.md`,
          versFichier({ ...base, [c.key]: value } as Entity),
          '2026-01-01',
        ) as unknown as Record<string, unknown>
        expect({ [c.key]: relu[c.key] }).toEqual({ [c.key]: value })
      }
    }
  })
})

describe('jalons', () => {
  const J = [
    { title: 'Livraison', due: '2026-03-01', reached: false },
    { title: 'Cadrage', due: '2026-01-15', reached: true },
  ]

  it('ajoute une ligne vide, que la saisie remplira', () => {
    expect(ajouterJalon(J)).toHaveLength(3)
    expect(ajouterJalon(J)[2]).toEqual({ title: '', reached: false })
  })

  it('retire et modifie sans toucher à la liste d’origine', () => {
    expect(retirerJalon(J, 0)).toEqual([J[1]])
    expect(majJalon(J, 1, { reached: false })[1].reached).toBe(false)
    expect(J[1].reached).toBe(true)
  })

  it('trie par échéance, les jalons sans date en dernier', () => {
    const avec = [...J, { title: 'Un jour', reached: false }]
    expect(trierJalons(avec).map((j) => j.title)).toEqual([
      'Cadrage',
      'Livraison',
      'Un jour',
    ])
  })

  it('écarte les jalons sans titre : une ligne abandonnée n’atteint pas le coffre', () => {
    expect(nettoyerJalons([...J, { title: '  ', reached: false }])).toEqual(J)
  })
})

describe('CHAMP_VERS_CODE', () => {
  /**
   * Le piège exact qui a cassé les colonnes du bloc `hub` : `CHAMPS` est le
   * vocabulaire que l'utilisateur tape — français, et stocké dans ses notes.
   * Lire `e['titre']` rend `undefined`, sans que rien ne proteste.
   */
  it('couvre chaque champ du vocabulaire de requête', () => {
    for (const c of CHAMPS) expect(CHAMP_VERS_CODE).toHaveProperty(c)
  })

  it('désigne des champs qui existent sur les entités', () => {
    const projet = versEntite(
      'p.md',
      '---\ntype: projet\ntitre: Un\nstatut: actif\necheance: 2026-01-01\ndomaine: dev\n---\n',
      '2026-01-01',
    )
    expect(lireChamp(projet, 'titre')).toBe('Un')
    expect(lireChamp(projet, 'statut')).toBe('actif')
    expect(lireChamp(projet, 'echeance')).toBe('2026-01-01')
    expect(lireChamp(projet, 'contexte')).toBe('dev')
  })
})
