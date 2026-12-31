import { QUERY_FIELDS } from '../ports'
import { toEntity, toFile } from './frontmatter'
import { TYPES, type Entity } from './types'
import { describe, expect, it } from 'vitest'
import {
  FIELD_TO_CODE,
  addMilestone,
  editableFields,
  areaInventory,
  normaliseArea,
  tagInventory,
  readField,
  updateMilestone,
  cleanMilestones,
  normaliseTag,
  renameTag,
  removeMilestone,
  sortMilestones,
  addVariable,
  renameVariable,
  setVariable,
  removeVariable,
  parseVariableValue,
  showVariableValue,
  arrangeFields,
  expectedFields,
  missingFields,
} from './fields'

describe('editableFields', () => {
  it('exposes the type’s own fields, then the shared ones', () => {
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
  it('counts each note once per tag', () => {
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

  it('keeps the accents', () => {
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

  it('removes when the target is empty', () => {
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

  it('ignores empty or absent areas', () => {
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
      variables: { env: 'staging' },
      bookmarks: { Wiki: 'https://wiki.example.com' },
    }

    for (const type of TYPES) {
      const base = toEntity(`${type}.md`, `---\ntype: ${type}\n---\n`, '2026-01-01')
      for (const c of editableFields(type)) {
        if (c.controle === 'lecture') continue
        const value = WITNESS[c.key] ?? '2026-02-03'
        const reread = toEntity(
          `${type}.md`,
          toFile({ ...base, [c.key]: value } as Entity),
          '2026-01-01',
        ) as unknown as Record<string, unknown>
        expect({ [c.key]: reread[c.key] }).toEqual({ [c.key]: value })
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
    const withIt = [...J, { title: 'Un jour', reached: false }]
    expect(sortMilestones(withIt).map((j) => j.title)).toEqual([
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

describe('variables', () => {
  const V = { env: 'staging', port: 8080 }

  it('adds a row under a free name rather than over an existing one', () => {
    expect(addVariable({})).toEqual({ variable: '' })
    expect(Object.keys(addVariable({ variable: '' }))).toEqual(['variable', 'variable2'])
  })

  it('renames without moving the row', () => {
    // Rebuilt in order: a row that jumps while being typed is unusable.
    expect(Object.keys(renameVariable(V, 'env', 'milieu'))).toEqual(['milieu', 'port'])
  })

  it('refuses a name one could not write in the code', () => {
    expect(renameVariable(V, 'env', 'mon-env')).toBe(V)
    expect(renameVariable(V, 'env', '2eme')).toBe(V)
    expect(renameVariable(V, 'env', '  ')).toBe(V)
  })

  it('refuses a rename onto a name already taken: it would lose a value', () => {
    expect(renameVariable(V, 'env', 'port')).toBe(V)
  })

  it('sets and removes', () => {
    expect(setVariable(V, 'port', 9000)).toEqual({ env: 'staging', port: 9000 })
    expect(setVariable(V, 'inconnue', 1)).toBe(V)
    expect(removeVariable(V, 'env')).toEqual({ port: 8080 })
  })

  it('reads the three unambiguous cases, and nothing else', () => {
    expect(parseVariableValue('8080')).toBe(8080)
    expect(parseVariableValue('-1.5')).toBe(-1.5)
    expect(parseVariableValue('true')).toBe(true)
    expect(parseVariableValue('["a","b"]')).toEqual(['a', 'b'])
    expect(parseVariableValue('{"a":1}')).toEqual({ a: 1 })
    expect(parseVariableValue('  ')).toBe('')
  })

  it('leaves a typed string alone, even one YAML would have read', () => {
    // A YAML parse would turn these into a time and a mapping, with nothing
    // on screen saying so.
    expect(parseVariableValue('12:30')).toBe('12:30')
    expect(parseVariableValue('a: 1')).toBe('a: 1')
    expect(parseVariableValue('{cassé')).toBe('{cassé')
  })

  it('shows a value the way the parse would read it back', () => {
    for (const v of [8080, true, 'staging', ['a'], { a: 1 }]) {
      expect(parseVariableValue(showVariableValue(v))).toEqual(v)
    }
  })
})

describe('normaliseArea', () => {
  it('folds case and spaces, the way a tag is folded', () => {
    expect(normaliseArea('  BSC GoCC ')).toBe('bsc-gocc')
  })

  it('keeps a hyphenated name as it is', () => {
    expect(normaliseArea('bsc-gocc')).toBe('bsc-gocc')
  })

  it('leaves nothing of an empty input, which means « no area »', () => {
    expect(normaliseArea('   ')).toBe('')
  })
})

describe('missingFields', () => {
  const action = (over: Record<string, unknown>) => ({
    type: 'action' as const,
    status: 'a-faire',
    ...over,
  })

  it('names what an open action lacks: its topic and its due date', () => {
    expect(missingFields(action({}))).toEqual(['project', 'due'])
    expect(missingFields(action({ project: 'projets/x.md', due: '2027-01-15' }))).toEqual(
      [],
    )
  })

  it('asks no due date of a finished or cancelled action', () => {
    expect(missingFields(action({ status: 'fait', project: 'p' }))).toEqual([])
    expect(missingFields(action({ status: 'annule', project: 'p' }))).toEqual([])
  })

  it('asks who an action waits on only while it is waiting', () => {
    expect(missingFields(action({ status: 'en-attente', project: 'p' }))).toEqual([
      'attendDe',
    ])
    expect(expectedFields(action({ status: 'a-faire' }))).not.toContain('attendDe')
  })

  it('asks a due date of an active project, not of a paused one', () => {
    const projet = { type: 'projet' as const, start: '2026-11-01' }
    expect(missingFields({ ...projet, status: 'actif' })).toEqual(['due', 'doneWhen'])
    expect(missingFields({ ...projet, status: 'en-pause' })).toEqual([])
  })

  it('counts an empty list as empty: a meeting with no participant lacks them', () => {
    const r = {
      type: 'reunion' as const,
      date: '2026-12-01',
      participants: [],
      projects: ['p'],
    }
    expect(missingFields(r)).toEqual(['participants'])
  })

  it('asks nothing of a free note', () => {
    expect(missingFields({ type: 'note' })).toEqual([])
  })
})

describe('arrangeFields', () => {
  it('shows the expected fields first, even empty, and folds the empty rest', () => {
    const { shown, folded } = arrangeFields({ type: 'action', status: 'a-faire' })
    expect(shown.map((f) => f.key)).toEqual(['status', 'project', 'due'])
    expect(folded.map((f) => f.key)).toEqual(expect.arrayContaining(['tags', 'attendDe']))
  })

  it('keeps in sight any other field that holds something', () => {
    const { shown, folded } = arrangeFields({
      type: 'action',
      status: 'a-faire',
      tags: ['client'],
    })
    expect(shown.map((f) => f.key)).toContain('tags')
    expect(folded.map((f) => f.key)).not.toContain('tags')
  })

  it('loses no field: shown and folded together are every editable field', () => {
    for (const type of TYPES) {
      const { shown, folded } = arrangeFields({ type })
      expect([...shown, ...folded].map((f) => f.key).sort()).toEqual(
        editableFields(type)
          .map((f) => f.key)
          .sort(),
      )
    }
  })
})

describe('doneWhen', () => {
  it('is asked of an active project, so one knows when to close it', () => {
    const p = {
      type: 'projet' as const,
      status: 'actif',
      start: '2026-12-01',
      due: '2027-03-01',
    }
    expect(missingFields(p)).toEqual(['doneWhen'])
    expect(
      missingFields({ ...p, doneWhen: 'Le tableau de bord tourne sur le vrai coffre' }),
    ).toEqual([])
  })

  it('is not asked of a finished project', () => {
    expect(expectedFields({ type: 'projet', status: 'termine' })).not.toContain(
      'doneWhen',
    )
  })
})
