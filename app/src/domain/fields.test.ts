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

  it('makes « modifie » uneditable: it is stamped on write', () => {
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
  it('evens out case, spaces and the leading hash', () => {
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

  it('merges without creating a duplicate', () => {
    // This is the whole point of merging: « projets » and « projet » become one tag.
    expect(renameTag(['projet', 'projets'], 'projets', 'projet')).toEqual(['projet'])
  })

  it('supprime quand la cible est vide', () => {
    expect(renameTag(['a', 'b'], 'a', '  ')).toEqual(['b'])
  })

  it('leaves untouched a list without the target tag', () => {
    expect(renameTag(['x'], 'a', 'b')).toEqual(['x'])
  })
})

describe('areaInventory', () => {
  it('counts and orders by frequency', () => {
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

describe('the keys of the editable fields', () => {
  /**
   * The guard that was missing.
   *
   * A control emits a patch applied to the entity, not to the frontmatter, so
   * its key must be a field *of the code*. Writing `titre` instead of `title`
   * breaks nothing the compiler can see — the field simply shows up empty,
   * for ever.
   */
  it('name code fields, not frontmatter keys', () => {
    const WITNESS: Record<string, unknown> = {
      tags: ['t'],
      participants: ['p.md'],
      projects: ['x.md'],
      milestones: [{ title: 'J', due: '2026-01-01', reached: true }],
    }

    for (const type of TYPES) {
      const base = toEntity(`${type}.md`, `---\ntype: ${type}\n---\n`, '2026-01-01')
      for (const c of editableFields(type)) {
        if (c.controle === 'lecture') continue
        const value = WITNESS[c.key] ?? '2026-02-03'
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

  it('adds an empty row, for the typing to fill', () => {
    expect(addMilestone(J)).toHaveLength(3)
    expect(addMilestone(J)[2]).toEqual({ title: '', reached: false })
  })

  it('removes and edits without touching the original list', () => {
    expect(removeMilestone(J, 0)).toEqual([J[1]])
    expect(updateMilestone(J, 1, { reached: false })[1].reached).toBe(false)
    expect(J[1].reached).toBe(true)
  })

  it('orders by due date, undated milestones last', () => {
    const avec = [...J, { title: 'Un jour', reached: false }]
    expect(sortMilestones(avec).map((j) => j.title)).toEqual([
      'Cadrage',
      'Livraison',
      'Un jour',
    ])
  })

  it('drops milestones with no title: an abandoned row never reaches the vault', () => {
    expect(cleanMilestones([...J, { title: '  ', reached: false }])).toEqual(J)
  })
})

describe('FIELD_TO_CODE', () => {
  /**
   * The exact trap that broke the `hub` block's columns: `QUERY_FIELDS` is the
   * vocabulary the user types — French, and stored in their notes. Reading
   * `e['titre']` yields `undefined`, with nothing to protest.
   */
  it('covers every field of the query vocabulary', () => {
    for (const c of QUERY_FIELDS) expect(FIELD_TO_CODE).toHaveProperty(c)
  })

  it('names fields that exist on the entities', () => {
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
