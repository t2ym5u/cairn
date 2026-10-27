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
  it('puts the title first: it carries the most meaning per character', () => {
    expect(
      textToIndex(note('titre: Refonte du socle')).startsWith('Refonte du socle'),
    ).toBe(true)
  })

  it('takes the tags along, which say what the note is about', () => {
    expect(textToIndex(note('titre: A\ntags: [veille, dette]'))).toContain(
      'veille, dette',
    )
  })

  /**
   * A meeting note must not look like another one because both contain
   * `console.log`.
   */
  it('drops the content of code fences', () => {
    const t = textToIndex(note('titre: A', 'du texte\n\n```ts\nconsole.log(1)\n```\n'))
    expect(t).toContain('du texte')
    expect(t).not.toContain('console.log')
  })

  it('cuts at a length we choose', () => {
    const t = textToIndex(note('titre: A', 'x '.repeat(5000)))
    expect(t.length).toBeLessThanOrEqual(MAX_LENGTH)
  })
})

describe('cosine', () => {
  it('is 1 for two collinear vectors, 0 for two orthogonal ones', () => {
    const a = new Float32Array([1, 0, 0])
    expect(cosine(a, new Float32Array([2, 0, 0]))).toBeCloseTo(1)
    expect(cosine(a, new Float32Array([0, 1, 0]))).toBeCloseTo(0)
  })

  it('returns 0 rather than NaN on a null or ill-sized vector', () => {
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

  it('ranks from nearest to furthest', () => {
    // Threshold at -1: we want to check the order, not the filtering.
    expect(nearest(v(1, 0), corpus, 10, -1).map((x) => x.id)).toEqual([
      'proche',
      'moyen',
      'loin',
    ])
  })

  /**
   * With no threshold, an off-topic query still returns twenty notes, each
   * with a confident-looking rank. Returning nothing is the honest answer.
   */
  it('prefers returning nothing to returning the least off-topic', () => {
    // A query orthogonal to the whole corpus returns nothing, rather than its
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

  it('refuses a size that is not a vector’s', () => {
    expect(toVector([1, 2, 3])).toHaveLength(0)
  })
})

describe('toReindex', () => {
  const n = { modified: '2026-03-10' }

  it('indexes what has never been indexed', () => {
    expect(toReindex(n, undefined, 'm')).toBe(true)
  })

  it('reindexes a note changed since', () => {
    expect(toReindex(n, { modele: 'm', maj: '2026-03-01' }, 'm')).toBe(true)
    expect(toReindex(n, { modele: 'm', maj: '2026-03-10' }, 'm')).toBe(false)
  })

  /** Two models share no space: comparing across them means nothing. */
  it('reindexes everything when the model changes', () => {
    expect(toReindex(n, { modele: 'autre', maj: '2026-12-31' }, 'm')).toBe(true)
  })
})
