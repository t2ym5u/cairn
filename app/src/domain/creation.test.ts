import { toEntity } from './frontmatter'
import { describe, expect, it } from 'vitest'
import {
  actionFromNote,
  existingFolders,
  freeId,
  normaliseFolder,
  newEntity,
  canOpenProject,
  slug,
} from './creation'

describe('slug', () => {
  it('strips accents and normalises punctuation', () => {
    expect(slug('Réunion de cadrage — été 2026')).toBe('reunion-de-cadrage-ete-2026')
  })

  it('never returns an empty string', () => {
    expect(slug('!!!')).toBe('sans-titre')
    expect(slug('')).toBe('sans-titre')
  })
})

describe('freeId', () => {
  it('range chaque type dans son dossier', () => {
    expect(freeId('reunion', 'Cadrage', [])).toBe('reunions/cadrage.md')
    expect(freeId('decision', 'Cadrage', [])).toBe('decisions/cadrage.md')
  })

  it("suffixes rather than overwriting an existing file", () => {
    const pris = ['notes/idee.md', 'notes/idee-2.md']
    expect(freeId('note', 'Idée', pris)).toBe('notes/idee-3.md')
  })
})

describe('custom folders', () => {
  it('files the note in the requested folder rather than the type’s', () => {
    expect(freeId('note', 'Idée', [], 'clients/acme')).toBe('clients/acme/idee.md')
  })

  it('transliterates and cleans a freely typed folder', () => {
    expect(normaliseFolder('/Clients/ Été 2026 //')).toBe('clients/ete-2026')
  })

  it('falls back on the type’s folder when the typed one is empty', () => {
    expect(freeId('note', 'Idée', [], '   ')).toBe('notes/idee.md')
  })

  it('picks up the folders already present in the vault', () => {
    expect(existingFolders(['notes/a.md', 'clients/acme/b.md', 'c.md'])).toEqual([
      'clients/acme',
      'notes',
    ])
  })
})

describe('newEntity', () => {
  const day = new Date('2026-10-21T10:00:00Z')

  it('renseigne les champs obligatoires du type', () => {
    expect(newEntity('projet', 'P', [], undefined, day)).toMatchObject({
      type: 'projet',
      status: 'actif',
      milestones: [],
    })
    expect(newEntity('action', 'A', [], undefined, day)).toMatchObject({
      type: 'action',
      status: 'a-faire',
      origin: 'manuel',
    })
    expect(newEntity('reunion', 'R', [], undefined, day)).toMatchObject({
      type: 'reunion',
      date: '2026-10-21',
      participants: [],
    })
  })
})

describe('actionFromNote', () => {
  const note = {
    id: 'notes/a.md',
    title: 'A',
    type: 'note' as const,
    project: 'projets/p.md',
  }

  it('takes the first sentence as the title and keeps everything in the body', () => {
    const r = actionFromNote(
      'Relancer le prestataire. Il faudra aussi vérifier le devis.',
      note,
    )
    expect(r.title).toBe('Relancer le prestataire.')
    expect(r.content).toContain('vérifier le devis')
  })

  it('truncates an over-long passage without cutting a word', () => {
    const long = `${'mot '.repeat(60)}fin`
    const r = actionFromNote(long, note)
    expect(r.title.length).toBeLessThanOrEqual(121)
    expect(r.title.endsWith('…')).toBe(true)
    expect(r.title).not.toMatch(/\wo…$/)
  })

  it('normalises spaces and line breaks', () => {
    expect(actionFromNote('  Faire\n   ceci  ', note).title).toBe('Faire ceci')
  })

  it('inherits the source note’s project', () => {
    expect(actionFromNote('x', note).project).toBe('projets/p.md')
  })

  it('attaches to the project itself when the source is a project', () => {
    const p = { id: 'projets/p.md', title: 'P', type: 'projet' as const }
    expect(actionFromNote('x', p).project).toBe('projets/p.md')
  })

  it('renvoie vers la source par un wikilink', () => {
    expect(actionFromNote('x', note).content).toContain('[[notes/a]]')
  })
})

describe('canOpenProject', () => {
  const actif = (id: string, modifie: string) =>
    toEntity(
      id,
      `---\ntype: projet\nstatut: actif\nmodifie: ${modifie}\n---\n`,
      '2026-01-01',
    )

  const cinq = [
    actif('p1.md', '2026-01-01'),
    actif('p2.md', '2026-02-01'),
    actif('p3.md', '2026-03-01'),
    actif('p4.md', '2026-04-01'),
    actif('p5.md', '2026-05-01'),
  ]

  it('lets you open one as long as the limit is not reached', () => {
    expect(canOpenProject(cinq.slice(0, 4), 5)).toBeNull()
  })

  /** The refusal, not the warning: a warning you can ignore will be ignored. */
  it('refuses at the limit', () => {
    const r = canOpenProject(cinq, 5)
    expect(r).toMatchObject({ raison: 'trop-de-projets', actifs: 5, limite: 5 })
  })

  it('offers first to free what has gone untouched the longest', () => {
    expect(canOpenProject(cinq, 5)!.aLiberer.map((p) => p.id)).toEqual([
      'p1.md',
      'p2.md',
      'p3.md',
      'p4.md',
      'p5.md',
    ])
  })

  it('does not count the project being reopened against itself', () => {
    expect(canOpenProject(cinq, 5, 'p3.md')).toBeNull()
  })

  it('counts active projects only', () => {
    const avecPauses = [
      ...cinq.slice(0, 2),
      toEntity('x.md', '---\ntype: projet\nstatut: en-pause\n---\n', '2026-01-01'),
      toEntity('y.md', '---\ntype: action\nstatut: a-faire\n---\n', '2026-01-01'),
    ]
    expect(canOpenProject(avecPauses, 3)).toBeNull()
  })
})
