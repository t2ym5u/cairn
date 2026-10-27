import { describe, expect, it } from 'vitest'
import { startingLimit, propose, survey, type RawNote } from './import'

const n = (id: string, contenu: string): RawNote => ({ id, contenu })

describe('survey', () => {
  const coffre = [
    n('projets/refonte.md', '---\ntags: [dev]\n---\n- [ ] une tâche\n'),
    n('projets/socle.md', '# Socle\n\ndu texte #veille\n'),
    n('notes/idee.md', '---\ntype: note\ntags: [veille]\n---\n'),
    n('racine.md', 'sans dossier\n'),
  ]

  it('compte ce qui est là, sans rien changer', () => {
    const r = survey(coffre)
    expect(r.total).toBe(4)
    expect(r.deja).toBe(1)
    expect(r.withTasks).toBe(1)
  })

  it('classe les dossiers du plus gros au plus petit', () => {
    expect(survey(coffre).dossiers).toEqual([
      { nom: 'projets', notes: 2 },
      { nom: 'notes', notes: 1 },
    ])
  })

  it('relève les tags du frontmatter comme ceux du corps', () => {
    expect(survey(coffre).tags).toEqual([
      { tag: 'veille', nombre: 2 },
      { tag: 'dev', nombre: 1 },
    ])
  })

  it('ne compte pas deux fois un tag répété dans une note', () => {
    expect(survey([n('a.md', '#veille et encore #veille')]).tags).toEqual([
      { tag: 'veille', nombre: 1 },
    ])
  })

  /** Une case déjà cochée n'annonce pas du travail à faire. */
  it('ne compte comme « avec tâches » que ce qui reste à faire', () => {
    expect(survey([n('a.md', '- [x] fini\n')]).withTasks).toBe(0)
  })
})

describe('propose', () => {
  it('propose un projet pour ce qui vit dans un dossier de projets', () => {
    const p = propose([n('projets/refonte.md', 'du texte')])
    expect(p).toEqual([
      { id: 'projets/refonte.md', type: 'projet', motif: 'import.motif.dossier' },
    ])
  })

  it('propose une réunion pour un dossier de comptes rendus, ou un nom daté', () => {
    expect(propose([n('reunions/a.md', 'x')])[0].type).toBe('reunion')
    expect(propose([n('divers/2026-03-10-point.md', 'x')])[0].type).toBe('reunion')
  })

  it('propose un projet à partir d’un nombre de tâches, et dit lequel', () => {
    const contenu = '- [ ] une\n- [ ] deux\n- [x] trois\n'
    expect(propose([n('notes/plan.md', contenu)])).toEqual([
      { id: 'notes/plan.md', type: 'projet', motif: 'import.motif.taches', nombre: 3 },
    ])
  })

  it('ne propose rien sous le seuil', () => {
    expect(propose([n('notes/plan.md', '- [ ] une\n- [ ] deux\n')])).toEqual([])
  })

  /** Une note déjà typée a été tranchée : on n'y revient pas. */
  it('laisse tranquille ce qui porte déjà un type', () => {
    expect(propose([n('projets/refonte.md', '---\ntype: note\n---\ndu texte')])).toEqual(
      [],
    )
  })

  it('ne propose rien pour une note ordinaire', () => {
    expect(propose([n('notes/idee.md', 'une idée')])).toEqual([])
  })
})

describe('startingLimit', () => {
  /**
   * Un coffre qui arrive avec quarante candidats serait refusé quarante fois
   * avant qu'on puisse rien faire. La limite est une discipline à prendre,
   * pas une punition pour le passé.
   */
  it('ne descend jamais sous la recommandation', () => {
    expect(startingLimit(0)).toBe(5)
    expect(startingLimit(3)).toBe(5)
  })

  it('part de ce qui est là quand c’est plus', () => {
    expect(startingLimit(23)).toBe(23)
  })

  it('reste dans ce que le réglage accepte', () => {
    expect(startingLimit(900)).toBe(50)
  })
})
