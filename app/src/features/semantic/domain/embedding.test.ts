import { describe, expect, it } from 'vitest'
import { toEntity } from '../../../domain/frontmatter'
import {
  toReindex,
  cosine,
  MAX_LENGTH,
  nearest,
  textToIndex,
  toBytes,
  toVector,
} from './embedding'

const note = (front: string, corps = '') =>
  toEntity('n.md', `---\n${front}\n---\n${corps}`, '2026-01-01')

describe('textToIndex', () => {
  it('met le titre en tête : il porte le plus de sens par caractère', () => {
    expect(
      textToIndex(note('titre: Refonte du socle')).startsWith('Refonte du socle'),
    ).toBe(true)
  })

  it('emporte les tags, qui disent de quoi parle la note', () => {
    expect(textToIndex(note('titre: A\ntags: [veille, dette]'))).toContain(
      'veille, dette',
    )
  })

  /**
   * Une note de réunion ne doit pas ressembler à une autre parce que toutes
   * deux contiennent `console.log`.
   */
  it('écarte le contenu des clôtures de code', () => {
    const t = textToIndex(note('titre: A', 'du texte\n\n```ts\nconsole.log(1)\n```\n'))
    expect(t).toContain('du texte')
    expect(t).not.toContain('console.log')
  })

  it('coupe à une longueur que nous choisissons', () => {
    const t = textToIndex(note('titre: A', 'x '.repeat(5000)))
    expect(t.length).toBeLessThanOrEqual(MAX_LENGTH)
  })
})

describe('cosine', () => {
  it('vaut 1 pour deux vectors colinéaires, 0 pour deux orthogonaux', () => {
    const a = new Float32Array([1, 0, 0])
    expect(cosine(a, new Float32Array([2, 0, 0]))).toBeCloseTo(1)
    expect(cosine(a, new Float32Array([0, 1, 0]))).toBeCloseTo(0)
  })

  it('rend 0 plutôt que NaN sur un vecteur nul ou mal taillé', () => {
    expect(cosine(new Float32Array([0, 0]), new Float32Array([1, 1]))).toBe(0)
    expect(cosine(new Float32Array([1]), new Float32Array([1, 1]))).toBe(0)
    expect(cosine(new Float32Array(0), new Float32Array(0))).toBe(0)
  })
})

describe('nearest', () => {
  const v = (x: number, y: number) => new Float32Array([x, y])
  const corpus = [
    { id: 'proche', vecteur: v(1, 0.1) },
    { id: 'moyen', vecteur: v(1, 1) },
    { id: 'loin', vecteur: v(-1, 0) },
  ]

  it('classe du plus proche au plus lointain', () => {
    // Seuil à -1 : on veut vérifier l'ordre, pas le filtrage.
    expect(nearest(v(1, 0), corpus, 10, -1).map((x) => x.id)).toEqual([
      'proche',
      'moyen',
      'loin',
    ])
  })

  /**
   * Sans seuil, une requête hors sujet rend quand même vingt notes, chacune
   * avec un rang d'apparence sûre. Ne rien render est la réponse honnête.
   */
  it('préfère ne rien render à render le moins hors sujet', () => {
    // Une requête orthogonale à tout le corpus ne rend rien, plutôt que son
    // moins pire.
    expect(nearest(v(0, -1), corpus, 10, 0.3).map((x) => x.id)).toEqual([])
    expect(nearest(v(1, 0), corpus, 10, 0.3).map((x) => x.id)).toEqual([
      'proche',
      'moyen',
    ])
  })

  it('respecte la limite', () => {
    expect(nearest(v(1, 0), corpus, 2, -1)).toHaveLength(2)
  })
})

describe('le stockage', () => {
  it('fait un aller-retour exact', () => {
    const v = new Float32Array([0.5, -0.25, 1e-8])
    expect([...toVector(toBytes(v))]).toEqual([...v])
  })

  it('refuse une taille qui n’est pas celle d’un vecteur', () => {
    expect(toVector([1, 2, 3])).toHaveLength(0)
  })
})

describe('toReindex', () => {
  const n = { modified: '2026-03-10' }

  it('indexe ce qui n’a jamais été indexé', () => {
    expect(toReindex(n, undefined, 'm')).toBe(true)
  })

  it('réindexe une note modifiée depuis', () => {
    expect(toReindex(n, { modele: 'm', maj: '2026-03-01' }, 'm')).toBe(true)
    expect(toReindex(n, { modele: 'm', maj: '2026-03-10' }, 'm')).toBe(false)
  })

  /** Deux modèles ne partagent pas d'espace : comparer entre eux ne veut rien dire. */
  it('réindexe tout quand le modèle change', () => {
    expect(toReindex(n, { modele: 'autre', maj: '2026-12-31' }, 'm')).toBe(true)
  })
})
