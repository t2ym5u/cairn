import { QUERY_FIELDS } from '../ports'
import { toEntity, toFile } from './frontmatter'
import { TYPES, type Entity } from './types'
import { describe, expect, it } from 'vitest'
import {
  FIELD_TO_CODE,
  addMilestone,
  editableFields,
  areaInventory,
  tagInventory,
  readField,
  updateMilestone,
  cleanMilestones,
  normaliseTag,
  renameTag,
  removeMilestone,
  sortMilestones,
} from './fields'

describe('editableFields', () => {
  it('expose les champs propres au type puis les communs', () => {
    const keys = editableFields('action').map((c) => c.key)
    expect(keys.slice(0, 2)).toEqual(['status', 'project'])
    expect(keys).toContain('tags')
  })

  it("rend « modifie » non modifiable : il est posé à l'écriture", () => {
    const modified = editableFields('note').find((c) => c.key === 'modified')
    expect(modified?.controle).toBe('lecture')
  })
})

describe('tagInventory', () => {
  it('compte chaque note une seule fois par tag', () => {
    const e = [{ tags: ['perso', 'perso', 'outil'] }, { tags: ['outil'] }]
    expect(tagInventory(e)).toEqual([
      { tag: 'outil', nombre: 2 },
      { tag: 'perso', nombre: 1 },
    ])
  })
})

describe('normaliseTag', () => {
  it('uniformise la casse, les espaces et le croisillon', () => {
    expect(normaliseTag('  #Mon Tag ')).toBe('mon-tag')
  })

  it('conserve les accents', () => {
    expect(normaliseTag('Réunion')).toBe('réunion')
  })
})

describe('renameTag', () => {
  it('renomme', () => {
    expect(renameTag(['a', 'b'], 'a', 'c')).toEqual(['c', 'b'])
  })

  it('fusionne sans créer de doublon', () => {
    // This is the whole point of merging: « projets » and « projet » become one tag.
    expect(renameTag(['projet', 'projets'], 'projets', 'projet')).toEqual(['projet'])
  })

  it('supprime quand la cible est vide', () => {
    expect(renameTag(['a', 'b'], 'a', '  ')).toEqual(['b'])
  })

  it('laisse intacte une liste sans le tag visé', () => {
    expect(renameTag(['x'], 'a', 'b')).toEqual(['x'])
  })
})

describe('areaInventory', () => {
  it('compte et classe par fréquence', () => {
    const e = [
      { area: 'interne' },
      { area: 'dev' },
      { area: 'interne' },
      { area: '  ' },
      {},
    ]
    expect(areaInventory(e)).toEqual([
      { area: 'interne', nombre: 2 },
      { area: 'dev', nombre: 1 },
    ])
  })

  it('ignore les domaines vides ou absents', () => {
    expect(areaInventory([{}, { area: '' }])).toEqual([])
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
      const base = toEntity(`${type}.md`, `---\ntype: ${type}\n---\n`, '2026-01-01')
      for (const c of editableFields(type)) {
        if (c.controle === 'lecture') continue
        const value = TEMOIN[c.key] ?? '2026-02-03'
        const relu = toEntity(
          `${type}.md`,
          toFile({ ...base, [c.key]: value } as Entity),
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
    expect(addMilestone(J)).toHaveLength(3)
    expect(addMilestone(J)[2]).toEqual({ title: '', reached: false })
  })

  it('retire et modifie sans toucher à la liste d’origine', () => {
    expect(removeMilestone(J, 0)).toEqual([J[1]])
    expect(updateMilestone(J, 1, { reached: false })[1].reached).toBe(false)
    expect(J[1].reached).toBe(true)
  })

  it('trie par échéance, les jalons sans date en dernier', () => {
    const avec = [...J, { title: 'Un jour', reached: false }]
    expect(sortMilestones(avec).map((j) => j.title)).toEqual([
      'Cadrage',
      'Livraison',
      'Un jour',
    ])
  })

  it('écarte les jalons sans titre : une ligne abandonnée n’atteint pas le coffre', () => {
    expect(cleanMilestones([...J, { title: '  ', reached: false }])).toEqual(J)
  })
})

describe('FIELD_TO_CODE', () => {
  /**
   * Le piège exact qui a cassé les colonnes du bloc `hub` : `QUERY_FIELDS` est le
   * vocabulaire que l'utilisateur tape — français, et stocké dans ses notes.
   * Lire `e['titre']` rend `undefined`, sans que rien ne proteste.
   */
  it('couvre chaque champ du vocabulaire de requête', () => {
    for (const c of QUERY_FIELDS) expect(FIELD_TO_CODE).toHaveProperty(c)
  })

  it('désigne des champs qui existent sur les entités', () => {
    const projet = toEntity(
      'p.md',
      '---\ntype: projet\ntitre: Un\nstatut: actif\necheance: 2026-01-01\ndomaine: dev\n---\n',
      '2026-01-01',
    )
    expect(readField(projet, 'titre')).toBe('Un')
    expect(readField(projet, 'statut')).toBe('actif')
    expect(readField(projet, 'echeance')).toBe('2026-01-01')
    expect(readField(projet, 'contexte')).toBe('dev')
  })
})
