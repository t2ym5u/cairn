import { versEntite } from './frontmatter'
import { describe, expect, it } from 'vitest'
import {
  actionDepuisNote,
  dossiersExistants,
  identifiant,
  normaliserDossier,
  nouvelleEntite,
  peutOuvrirProjet,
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

describe('identifiant', () => {
  it('range chaque type dans son dossier', () => {
    expect(identifiant('reunion', 'Cadrage', [])).toBe('reunions/cadrage.md')
    expect(identifiant('decision', 'Cadrage', [])).toBe('decisions/cadrage.md')
  })

  it("suffixe plutôt que d'écraser un fichier existant", () => {
    const pris = ['notes/idee.md', 'notes/idee-2.md']
    expect(identifiant('note', 'Idée', pris)).toBe('notes/idee-3.md')
  })
})

describe('dossiers personnalisés', () => {
  it('range la note dans le dossier demandé plutôt que celui du type', () => {
    expect(identifiant('note', 'Idée', [], 'clients/acme')).toBe('clients/acme/idee.md')
  })

  it('translittère et nettoie un dossier saisi librement', () => {
    expect(normaliserDossier('/Clients/ Été 2026 //')).toBe('clients/ete-2026')
  })

  it('retombe sur le dossier du type si le dossier saisi est vide', () => {
    expect(identifiant('note', 'Idée', [], '   ')).toBe('notes/idee.md')
  })

  it('relève les dossiers déjà présents dans le coffre', () => {
    expect(dossiersExistants(['notes/a.md', 'clients/acme/b.md', 'c.md'])).toEqual([
      'clients/acme',
      'notes',
    ])
  })
})

describe('nouvelleEntite', () => {
  const day = new Date('2026-10-21T10:00:00Z')

  it('renseigne les champs obligatoires du type', () => {
    expect(nouvelleEntite('projet', 'P', [], undefined, day)).toMatchObject({
      type: 'projet',
      status: 'actif',
      milestones: [],
    })
    expect(nouvelleEntite('action', 'A', [], undefined, day)).toMatchObject({
      type: 'action',
      status: 'a-faire',
      origin: 'manuel',
    })
    expect(nouvelleEntite('reunion', 'R', [], undefined, day)).toMatchObject({
      type: 'reunion',
      date: '2026-10-21',
      participants: [],
    })
  })
})

describe('actionDepuisNote', () => {
  const note = {
    id: 'notes/a.md',
    title: 'A',
    type: 'note' as const,
    project: 'projets/p.md',
  }

  it('prend la première phrase comme titre et garde tout dans le corps', () => {
    const r = actionDepuisNote(
      'Relancer le prestataire. Il faudra aussi vérifier le devis.',
      note,
    )
    expect(r.title).toBe('Relancer le prestataire.')
    expect(r.content).toContain('vérifier le devis')
  })

  it('tronque un passage trop long sans couper un mot', () => {
    const long = `${'mot '.repeat(60)}fin`
    const r = actionDepuisNote(long, note)
    expect(r.title.length).toBeLessThanOrEqual(121)
    expect(r.title.endsWith('…')).toBe(true)
    expect(r.title).not.toMatch(/\wo…$/)
  })

  it('normalise les espaces et les retours à la ligne', () => {
    expect(actionDepuisNote('  Faire\n   ceci  ', note).title).toBe('Faire ceci')
  })

  it('hérite du projet de la note source', () => {
    expect(actionDepuisNote('x', note).project).toBe('projets/p.md')
  })

  it('rattache au projet lui-même quand la source est un projet', () => {
    const p = { id: 'projets/p.md', title: 'P', type: 'projet' as const }
    expect(actionDepuisNote('x', p).project).toBe('projets/p.md')
  })

  it('renvoie vers la source par un wikilink', () => {
    expect(actionDepuisNote('x', note).content).toContain('[[notes/a]]')
  })
})

describe('peutOuvrirProjet', () => {
  const actif = (id: string, modifie: string) =>
    versEntite(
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
    expect(peutOuvrirProjet(cinq.slice(0, 4), 5)).toBeNull()
  })

  /** Le refus, pas l'avertissement : un avertissement qu'on peut ignorer sera ignoré. */
  it('refuse à la limite', () => {
    const r = peutOuvrirProjet(cinq, 5)
    expect(r).toMatchObject({ raison: 'trop-de-projets', actifs: 5, limite: 5 })
  })

  it('propose d’abord de libérer ce qu’on n’a pas touché depuis le plus longtemps', () => {
    expect(peutOuvrirProjet(cinq, 5)!.aLiberer.map((p) => p.id)).toEqual([
      'p1.md',
      'p2.md',
      'p3.md',
      'p4.md',
      'p5.md',
    ])
  })

  it('ne compte pas contre lui-même le projet qu’on rouvre', () => {
    expect(peutOuvrirProjet(cinq, 5, 'p3.md')).toBeNull()
  })

  it('ne compte que les projets actifs', () => {
    const avecPauses = [
      ...cinq.slice(0, 2),
      versEntite('x.md', '---\ntype: projet\nstatut: en-pause\n---\n', '2026-01-01'),
      versEntite('y.md', '---\ntype: action\nstatut: a-faire\n---\n', '2026-01-01'),
    ]
    expect(peutOuvrirProjet(avecPauses, 3)).toBeNull()
  })
})
