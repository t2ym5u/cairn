import { describe, expect, it } from 'vitest'
import { appliquerModele, modeles, modelesDeBloc, modelesDeNote } from './templates'
import type { Entity } from './types'

// Titre par défaut : le nom de fichier sans extension, comme le fait `versEntite`.
const note = (id: string, extra: Record<string, unknown> = {}): Entity =>
  ({
    id, type: 'note', title: id.split('/').pop()!.replace(/\.md$/, ''), created: '2026-01-01',
    modified: '2026-01-01', content: 'corps', links: [], tags: [], ...extra,
  }) as Entity

describe('modeles', () => {
  const coffre: Entity[] = [
    note('_modeles/reunion-hebdo.md', { pourType: 'reunion' }),
    note('_modeles/checklist.md', { bloc: true }),
    note('_modeles/libre.md'),
    note('notes/pas-un-modele.md'),
  ]

  it('ne retient que le dossier des modèles', () => {
    expect(modeles(coffre).map((m) => m.id)).not.toContain('notes/pas-un-modele.md')
    expect(modeles(coffre)).toHaveLength(3)
  })

  it('propose un modèle typé au seul type visé', () => {
    const tous = modeles(coffre)
    expect(modelesDeNote(tous, 'reunion').map((m) => m.nom)).toEqual(['libre', 'reunion-hebdo'])
    expect(modelesDeNote(tous, 'action').map((m) => m.nom)).toEqual(['libre'])
  })

  it('sépare les blocs des modèles de note', () => {
    const tous = modeles(coffre)
    expect(modelesDeBloc(tous).map((m) => m.nom)).toEqual(['checklist'])
    expect(modelesDeNote(tous, 'note').map((m) => m.nom)).not.toContain('checklist')
  })
})

describe('appliquerModele', () => {
  const quand = new Date('2026-10-21T09:05:00')

  it('substitue date, heure et titre', () => {
    const r = appliquerModele('{{date}} {{heure}} — {{titre}}', {
      title: 'Point hebdo', maintenant: quand,
    })
    expect(r).toBe('2026-10-21 09:05 — Point hebdo')
  })

  it('accepte des variables libres', () => {
    expect(appliquerModele('{{projet}}', { projet: 'Alpha', maintenant: quand })).toBe('Alpha')
  })

  it('laisse une variable inconnue telle quelle', () => {
    // Une coquille doit se voir dans la note produite, pas disparaître.
    expect(appliquerModele('{{inexistant}}', { maintenant: quand })).toBe('{{inexistant}}')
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
