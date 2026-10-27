/**
 * At what scale do the assumptions hold?
 *
 * Everything was designed for « a few thousand notes » — incremental reload,
 * rawOne-force cosine — and none of it had ever run on a vault that size. This
 * file measures, against real SQLite.
 *
 * It is not a performance test in the strict sense: a shared machine gives no
 * reproducible number. The bounds are **wide** on purpose — they catch a
 * collapse by an order of magnitude, not a ten-percent regression. A tight
 * threshold here would be a test that fails at random, and a test that fails
 * at random ends up switched off.
 */
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toEntity } from '../../domain/frontmatter'
import type { Entity } from '../../domain/types'
import { nearest } from '../../features/semantic/domain/embedding'

let rawOne: DatabaseSync

function place(sql: string, params: unknown[]): [string, unknown[]] {
  const ordered: unknown[] = []
  const out = sql.replace(/\$(\d+)/g, (_m, n: string) => {
    ordered.push(params[Number(n) - 1])
    return '?'
  })
  return [out, ordered]
}

const toSql = (v: unknown) =>
  Array.isArray(v) ? new Uint8Array(v as number[]) : (v as never)

vi.mock('@tauri-apps/plugin-sql', () => ({
  default: {
    load: async () => ({
      execute: async (sql: string, params: unknown[] = []) => {
        const [q, p] = place(sql, params)
        rawOne.prepare(q).run(...(p.map(toSql) as never[]))
      },
      select: async (sql: string, params: unknown[] = []) => {
        const [q, p] = place(sql, params)
        return rawOne.prepare(q).all(...(p.map(toSql) as never[]))
      },
    }),
  },
}))

const { SqliteIndex } = await import('./index-sqlite')

/** A vault bigger than anybody's, to see where it bends. */
const SIZE = 5000

const WORDS = [
  'réunion',
  'refonte',
  'passerelle',
  'migration',
  'recette',
  'budget',
  'arbitrage',
  'relance',
  'audit',
  'cadrage',
]

function syntheticVault(n: number): Entity[] {
  const out: Entity[] = []
  for (let i = 0; i < n; i++) {
    const type = ['note', 'action', 'projet', 'reunion'][i % 4]
    const word = WORDS[i % WORDS.length]
    const corps = Array.from(
      { length: 40 },
      (_, k) => `${WORDS[(i + k) % WORDS.length]} ligne ${k} du contenu`,
    ).join('\n')
    out.push(
      toEntity(
        `dossier${i % 20}/note-${i}.md`,
        `---\ntype: ${type}\ntitre: ${word} ${i}\nstatut: ${
          i % 3 === 0 ? 'a-faire' : 'fait'
        }\nprojet: dossier0/note-0.md\nmodifie: 2026-0${(i % 9) + 1}-01\n---\n${corps}\n` +
          `\nvoir [[dossier${(i + 1) % 20}/note-${(i + 1) % n}]]\n`,
        '2026-01-01',
      ),
    )
  }
  return out
}

const clock = async (f: () => Promise<unknown>): Promise<number> => {
  const t = performance.now()
  await f()
  return performance.now() - t
}

beforeEach(() => {
  rawOne = new DatabaseSync(':memory:')
})

describe(`un coffre de ${SIZE} notes`, () => {
  it('rebuilds, searches and filters without collapsing', async () => {
    const vault = syntheticVault(SIZE)
    const index = new SqliteIndex()
    await index.utiliser('echelle')

    const buildTime = await clock(() => index.rebuild(vault))
    const fullText = await clock(() => index.chercher({ text: 'passerelle' }))
    const filterOn = await clock(() =>
      index.chercher({ types: ['action'], statuts: ['a-faire'] }),
    )
    const backward = await clock(() => index.backlinks('dossier1/note-1.md'))
    const agregat = await clock(() =>
      index.agreger({ types: ['action'], grouperPar: 'statut', agregat: 'compte' }),
    )

    console.log(
      `\n  ${SIZE} notes — construction ${buildTime | 0} ms · plein texte ` +
        `${fullText | 0} ms · filtre ${filterOn | 0} ms · rétroliens ${backward | 0} ms · ` +
        `agrégat ${agregat | 0} ms\n`,
    )

    // Wide bounds: we catch an order of magnitude, not ten percent.
    expect(buildTime).toBeLessThan(30_000)
    for (const [quoi, ms] of [
      ['plein texte', fullText],
      ['filtre', filterOn],
      ['rétroliens', backward],
      ['agrégat', agregat],
    ] as const) {
      expect({ [quoi]: ms < 2000 }).toEqual({ [quoi]: true })
    }

    // And the results are right, not merely fast.
    expect((await index.chercher({ text: 'passerelle' })).length).toBeGreaterThan(0)
  }, 120_000)

  it('compares the vectors by brute force without collapsing', async () => {
    // 768 dimensions : la taille que rend `nomic-embed-text`.
    const vectors = Array.from({ length: SIZE }, (_, i) => ({
      id: `n${i}`,
      vecteur: Float32Array.from({ length: 768 }, (_, k) => Math.sin(i * 0.01 + k)),
    }))
    const query = vectors[0].vecteur

    const ms = await clock(async () => nearest(query, vectors, 20))
    console.log(`  cosine sur ${SIZE} vectors de 768 — ${ms | 0} ms\n`)

    // ADR-0005 bets rawOne force is enough at this scale. Here is the bound.
    expect(ms).toBeLessThan(2000)
  }, 60_000)
})
