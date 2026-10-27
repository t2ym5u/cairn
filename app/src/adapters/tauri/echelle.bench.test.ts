/**
 * À quelle échelle les hypothèses tiennent-elles ?
 *
 * Tout a été conçu pour « quelques milliers de notes » — rechargement
 * incrémental, cosinus en force brute — et rien n'avait jamais tourné sur un
 * coffre de cette taille. Ce fichier mesure, sur du vrai SQLite.
 *
 * Ce n'est pas un test de performance au sens strict : une machine partagée ne
 * donne pas de chiffre reproductible. Les bornes sont **larges** à dessein —
 * elles attrapent un effondrement d'ordre de grandeur, pas une régression de
 * dix pour cent. Un seuil serré ici serait un test qui échoue au hasard, et un
 * test qui échoue au hasard finit désactivé.
 */
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { versEntite } from '../../domain/frontmatter'
import type { Entity } from '../../domain/types'
import { plusProches } from '../../features/semantic/domain/embedding'

let brute: DatabaseSync

function positionner(sql: string, params: unknown[]): [string, unknown[]] {
  const ordonnes: unknown[] = []
  const out = sql.replace(/\$(\d+)/g, (_m, n: string) => {
    ordonnes.push(params[Number(n) - 1])
    return '?'
  })
  return [out, ordonnes]
}

const versSql = (v: unknown) =>
  Array.isArray(v) ? new Uint8Array(v as number[]) : (v as never)

vi.mock('@tauri-apps/plugin-sql', () => ({
  default: {
    load: async () => ({
      execute: async (sql: string, params: unknown[] = []) => {
        const [q, p] = positionner(sql, params)
        brute.prepare(q).run(...(p.map(versSql) as never[]))
      },
      select: async (sql: string, params: unknown[] = []) => {
        const [q, p] = positionner(sql, params)
        return brute.prepare(q).all(...(p.map(versSql) as never[]))
      },
    }),
  },
}))

const { SqliteIndex } = await import('./index-sqlite')

/** Un coffre plus gros que celui de quiconque, pour voir où ça plie. */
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

function coffreSynthetique(n: number): Entity[] {
  const out: Entity[] = []
  for (let i = 0; i < n; i++) {
    const type = ['note', 'action', 'projet', 'reunion'][i % 4]
    const mot = MOTS[i % MOTS.length]
    const corps = Array.from(
      { length: 40 },
      (_, k) => `${MOTS[(i + k) % MOTS.length]} ligne ${k} du contenu`,
    ).join('\n')
    out.push(
      versEntite(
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
    const coffre = coffreSynthetique(TAILLE)
    const index = new SqliteIndex()
    await index.utiliser('echelle')

    const construction = await chrono(() => index.rebuild(coffre))
    const pleinTexte = await chrono(() => index.chercher({ text: 'passerelle' }))
    const filtre = await chrono(() =>
      index.chercher({ types: ['action'], statuts: ['a-faire'] }),
    )
    const retro = await chrono(() => index.retroliens('dossier1/note-1.md'))
    const agregat = await chrono(() =>
      index.agreger({ types: ['action'], grouperPar: 'statut', agregat: 'compte' }),
    )

    // eslint-disable-next-line no-console -- le chiffre est le produit du test
    console.log(
      `\n  ${TAILLE} notes — construction ${construction | 0} ms · plein texte ` +
        `${pleinTexte | 0} ms · filtre ${filtre | 0} ms · rétroliens ${retro | 0} ms · ` +
        `agrégat ${agregat | 0} ms\n`,
    )

    // Bornes larges : on attrape un ordre de grandeur, pas dix pour cent.
    expect(construction).toBeLessThan(30_000)
    for (const [quoi, ms] of [
      ['plein texte', pleinTexte],
      ['filtre', filtre],
      ['rétroliens', retro],
      ['agrégat', agregat],
    ] as const) {
      expect({ [quoi]: ms < 2000 }).toEqual({ [quoi]: true })
    }

    // Et les résultats sont justes, pas seulement rapides.
    expect((await index.chercher({ text: 'passerelle' })).length).toBeGreaterThan(0)
  }, 120_000)

  it('compare les vecteurs en force brute sans s’écrouler', async () => {
    // 768 dimensions : la taille que rend `nomic-embed-text`.
    const vecteurs = Array.from({ length: TAILLE }, (_, i) => ({
      id: `n${i}`,
      vecteur: Float32Array.from({ length: 768 }, (_, k) => Math.sin(i * 0.01 + k)),
    }))
    const requete = vecteurs[0].vecteur

    const ms = await chrono(async () => plusProches(requete, vecteurs, 20))
    // eslint-disable-next-line no-console -- le chiffre est le produit du test
    console.log(`  cosinus sur ${TAILLE} vecteurs de 768 — ${ms | 0} ms\n`)

    // ADR-0005 parie que la force brute suffit à cette échelle. Voici la borne.
    expect(ms).toBeLessThan(2000)
  }, 60_000)
})
