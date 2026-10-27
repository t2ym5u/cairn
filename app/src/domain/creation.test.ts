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
  it('retire les accents et normalise la ponctuation', () => {
    expect(slug('Réunion de cadrage — été 2026')).toBe('reunion-de-cadrage-ete-2026')
  })

  it('ne rend jamais une chaîne vide', () => {
    expect(slug('!!!')).toBe('sans-titre')
    expect(slug('')).toBe('sans-titre')
  })
})

describe('freeId', () => {
  it('range chaque type dans son dossier', () => {
    expect(freeId('reunion', 'Cadrage', [])).toBe('reunions/cadrage.md')
    expect(freeId('decision', 'Cadrage', [])).toBe('decisions/cadrage.md')
  })

  it("suffixe plutôt que d'écraser un fichier existant", () => {
    const pris = ['notes/idee.md', 'notes/idee-2.md']
    expect(freeId('note', 'Idée', pris)).toBe('notes/idee-3.md')
  })
})

describe('dossiers personnalisés', () => {
  it('range la note dans le dossier demandé plutôt que celui du type', () => {
    expect(freeId('note', 'Idée', [], 'clients/acme')).toBe('clients/acme/idee.md')
  })

  it('translittère et nettoie un dossier saisi librement', () => {
    expect(normaliseFolder('/Clients/ Été 2026 //')).toBe('clients/ete-2026')
  })

  it('retombe sur le dossier du type si le dossier saisi est vide', () => {
    expect(freeId('note', 'Idée', [], '   ')).toBe('notes/idee.md')
  })

  it('relève les dossiers déjà présents dans le coffre', () => {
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

  it('prend la première phrase comme titre et garde tout dans le corps', () => {
    const r = actionFromNote(
      'Relancer le prestataire. Il faudra aussi vérifier le devis.',
      note,
    )
    expect(r.title).toBe('Relancer le prestataire.')
    expect(r.content).toContain('vérifier le devis')
  })

  it('tronque un passage trop long sans couper un mot', () => {
    const long = `${'mot '.repeat(60)}fin`
    const r = actionFromNote(long, note)
    expect(r.title.length).toBeLessThanOrEqual(121)
    expect(r.title.endsWith('…')).toBe(true)
    expect(r.title).not.toMatch(/\wo…$/)
  })

  it('normalise les espaces et les retours à la ligne', () => {
    expect(actionFromNote('  Faire\n   ceci  ', note).title).toBe('Faire ceci')
  })

  it('hérite du projet de la note source', () => {
    expect(actionFromNote('x', note).project).toBe('projets/p.md')
  })

  it('attachedTo au projet lui-même quand la source est un projet', () => {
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

  it('laisse ouvrir tant que la limite n’est pas atteinte', () => {
    expect(canOpenProject(cinq.slice(0, 4), 5)).toBeNull()
  })

  /** Le refus, pas l'avertissement : un avertissement qu'on peut ignorer sera ignoré. */
  it('refuse à la limite', () => {
    const r = canOpenProject(cinq, 5)
    expect(r).toMatchObject({ raison: 'trop-de-projets', actifs: 5, limite: 5 })
  })

  it('propose d’abord de libérer ce qu’on n’a pas touché depuis le plus longtemps', () => {
    expect(canOpenProject(cinq, 5)!.aLiberer.map((p) => p.id)).toEqual([
      'p1.md',
      'p2.md',
      'p3.md',
      'p4.md',
      'p5.md',
    ])
  })

  it('ne compte pas contre lui-même le projet qu’on rouvre', () => {
    expect(canOpenProject(cinq, 5, 'p3.md')).toBeNull()
  })

  it('ne compte que les projets actifs', () => {
    const avecPauses = [
      ...cinq.slice(0, 2),
      toEntity('x.md', '---\ntype: projet\nstatut: en-pause\n---\n', '2026-01-01'),
      toEntity('y.md', '---\ntype: action\nstatut: a-faire\n---\n', '2026-01-01'),
    ]
    expect(canOpenProject(avecPauses, 3)).toBeNull()
  })
})
