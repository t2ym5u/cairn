import { describe, expect, it } from 'vitest'
import { appliquerModele, templates, modelesDeBloc, modelesDeNote } from './templates'
import type { Entity } from './types'

// Default title: the file name without extension, as `versEntite` does.
const note = (id: string, extra: Record<string, unknown> = {}): Entity =>
  ({
    id,
    type: 'note',
    title: id.split('/').pop()!.replace(/\.md$/, ''),
    created: '2026-01-01',
    modified: '2026-01-01',
    content: 'corps',
    links: [],
    tags: [],
    ...extra,
  }) as Entity

describe('modeles', () => {
  const vault: Entity[] = [
    note('_modeles/reunion-hebdo.md', { pourType: 'reunion' }),
    note('_modeles/checklist.md', { bloc: true }),
    note('_modeles/libre.md'),
    note('notes/pas-un-modele.md'),
  ]

  it('ne retient que le dossier des modèles', () => {
    expect(templates(vault).map((m) => m.id)).not.toContain('notes/pas-un-modele.md')
    expect(templates(vault)).toHaveLength(3)
  })

  it('propose un modèle typé au seul type visé', () => {
    const tous = templates(vault)
    expect(modelesDeNote(tous, 'reunion').map((m) => m.name)).toEqual([
      'libre',
      'reunion-hebdo',
    ])
    expect(modelesDeNote(tous, 'action').map((m) => m.name)).toEqual(['libre'])
  })

  it('sépare les blocs des modèles de note', () => {
    const tous = templates(vault)
    expect(modelesDeBloc(tous).map((m) => m.name)).toEqual(['checklist'])
    expect(modelesDeNote(tous, 'note').map((m) => m.name)).not.toContain('checklist')
  })
})

describe('appliquerModele', () => {
  const quand = new Date('2026-10-21T09:05:00')

  it('substitue date, heure et titre', () => {
    const r = appliquerModele('{{date}} {{heure}} — {{titre}}', {
      title: 'Point hebdo',
      maintenant: quand,
    })
    expect(r).toBe('2026-10-21 09:05 — Point hebdo')
  })

  it('accepte des variables libres', () => {
    expect(appliquerModele('{{projet}}', { projet: 'Alpha', maintenant: quand })).toBe(
      'Alpha',
    )
  })

  it('laisse une variable inconnue telle quelle', () => {
    // A typo should show up in the resulting note, not vanish.
    expect(appliquerModele('{{inexistant}}', { maintenant: quand })).toBe(
      '{{inexistant}}',
    )
  })

  it('tolère les espaces dans les accolades', () => {
    expect(appliquerModele('{{  date  }}', { maintenant: quand })).toBe('2026-10-21')
  })

  it('substitue toutes les occurrences', () => {
    expect(appliquerModele('{{date}}/{{date}}', { maintenant: quand })).toBe(
      '2026-10-21/2026-10-21',
    )
  })
})
