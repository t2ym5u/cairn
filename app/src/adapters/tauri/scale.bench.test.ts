/**
 * At what scale do the assumptions hold?
 *
 * Everything was designed for « a few thousand notes » — incremental reload,
 * brute-force cosine — and none of it had ever run on a vault that size. This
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

let brute: DatabaseSync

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
        brute.prepare(q).run(...(p.map(toSql) as never[]))
      },
      select: async (sql: string, params: unknown[] = []) => {
        const [q, p] = place(sql, params)
        return brute.prepare(q).all(...(p.map(toSql) as never[]))
      },
    }),
  },
}))

const { SqliteIndex } = await import('./index-sqlite')

/** A vault bigger than anybody's, to see where it bends. */
const TAILLE = 5000

const MOTS = [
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
    const mot = MOTS[i % MOTS.length]
    const corps = Array.from(
      { length: 40 },
      (_, k) => `${MOTS[(i + k) % MOTS.length]} ligne ${k} du contenu`,
    ).join('\n')
    out.push(
      toEntity(
        `dossier${i % 20}/note-${i}.md`,
        `---\ntype: ${type}\ntitre: ${mot} ${i}\nstatut: ${
          i % 3 === 0 ? 'a-faire' : 'fait'
        }\nprojet: dossier0/note-0.md\nmodifie: 2026-0${(i % 9) + 1}-01\n---\n${corps}\n` +
          `\nvoir [[dossier${(i + 1) % 20}/note-${(i + 1) % n}]]\n`,
        '2026-01-01',
      ),
    )
  }
  return out
}

const chrono = async (f: () => Promise<unknown>): Promise<number> => {
  const t = performance.now()
  await f()
  return performance.now() - t
}

beforeEach(() => {
  brute = new DatabaseSync(':memory:')
})

describe(`un coffre de ${TAILLE} notes`, () => {
  it('se reconstruit, se cherche et se filtre sans effondrement', async () => {
    const coffre = syntheticVault(TAILLE)
    const index = new SqliteIndex()
    await index.utiliser('echelle')

    const construction = await chrono(() => index.rebuild(coffre))
    const fullText = await chrono(() => index.chercher({ text: 'passerelle' }))
    const filtre = await chrono(() =>
      index.chercher({ types: ['action'], statuts: ['a-faire'] }),
    )
    const retro = await chrono(() => index.retroliens('dossier1/note-1.md'))
    const agregat = await chrono(() =>
      index.agreger({ types: ['action'], grouperPar: 'statut', agregat: 'compte' }),
    )

    console.log(
      `\n  ${TAILLE} notes — construction ${construction | 0} ms · plein texte ` +
        `${fullText | 0} ms · filtre ${filtre | 0} ms · rétroliens ${retro | 0} ms · ` +
        `agrégat ${agregat | 0} ms\n`,
    )

    // Wide bounds: we catch an order of magnitude, not ten percent.
    expect(construction).toBeLessThan(30_000)
    for (const [quoi, ms] of [
      ['plein texte', fullText],
      ['filtre', filtre],
      ['rétroliens', retro],
      ['agrégat', agregat],
    ] as const) {
      expect({ [quoi]: ms < 2000 }).toEqual({ [quoi]: true })
    }

    // And the results are right, not merely fast.
    expect((await index.chercher({ text: 'passerelle' })).length).toBeGreaterThan(0)
  }, 120_000)

  it('compares the vectors by brute force without collapsing', async () => {
    // 768 dimensions : la taille que rend `nomic-embed-text`.
    const vectors = Array.from({ length: TAILLE }, (_, i) => ({
      id: `n${i}`,
      vecteur: Float32Array.from({ length: 768 }, (_, k) => Math.sin(i * 0.01 + k)),
    }))
    const requete = vectors[0].vecteur

    const ms = await chrono(async () => nearest(requete, vectors, 20))
    console.log(`  cosine sur ${TAILLE} vectors de 768 — ${ms | 0} ms\n`)

    // ADR-0005 bets brute force is enough at this scale. Here is the bound.
    expect(ms).toBeLessThan(2000)
  }, 60_000)
})
