/**
 * `SqliteIndex`, sur **du vrai SQLite**.
 *
 * `node:sqlite` remplace `plugin-sql` : même moteur, FTS5 compris. Simuler la
 * base aurait testé l'imitation plutôt que le schéma — or c'est le schéma, les
 * requêtes et l'accentuation qui cassent en silence.
 *
 * L'index est reconstructible (ADR-0001) : rien ici ne vérifie qu'il survit,
 * seulement qu'il répond juste.
 */
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { versEntite } from '../../domain/frontmatter'
import type { Entity } from '../../domain/types'

/* ------------------------------- `plugin-sql` au-dessus de `node:sqlite` */

let brute: DatabaseSync

/**
 * `plugin-sql` numérote ses paramètres (`$1`), `node:sqlite` les veut
 * positionnels. Un même `$n` peut revenir plusieurs fois — dans un `UPSERT`
 * notamment — donc on reconstruit la liste dans l'ordre des occurrences.
 */
function positionner(sql: string, params: unknown[]): [string, unknown[]] {
  const ordonnes: unknown[] = []
  const out = sql.replace(/\$(\d+)/g, (_m, n: string) => {
    ordonnes.push(params[Number(n) - 1])
    return '?'
  })
  return [out, ordonnes]
}

const lisible = (v: unknown) =>
  v instanceof Uint8Array ? [...v] : v === undefined ? null : v

vi.mock('@tauri-apps/plugin-sql', () => ({
  default: {
    load: async () => ({
      execute: async (sql: string, params: unknown[] = []) => {
        const [q, p] = positionner(sql, params)
        brute.prepare(q).run(...(p.map(versSql) as never[]))
      },
      select: async (sql: string, params: unknown[] = []) => {
        const [q, p] = positionner(sql, params)
        return brute
          .prepare(q)
          .all(...(p.map(versSql) as never[]))
          .map((r: Record<string, unknown>) =>
            Object.fromEntries(Object.entries(r).map(([k, v]) => [k, lisible(v)])),
          )
      },
    }),
  },
}))

/** Les tableaux d'octets voyagent en BLOB ; le reste tel quel. */
const versSql = (v: unknown) =>
  Array.isArray(v) ? new Uint8Array(v as number[]) : (v as never)

const { SqliteIndex } = await import('./index-sqlite')

const note = (id: string, front: string, corps = ''): Entity =>
  versEntite(id, `---\n${front}\n---\n${corps}`, '2026-01-01')

async function index(entities: Entity[]) {
  const i = new SqliteIndex()
  await i.utiliser('test')
  await i.rebuild(entities)
  return i
}

beforeEach(() => {
  brute = new DatabaseSync(':memory:')
})

/* ------------------------------------------------------------------ tests */

describe('recherche plein texte', () => {
  const coffre = [
    note(
      'a.md',
      'type: action\ntitre: Préparer la réunion\nstatut: a-faire',
      'ordre du jour',
    ),
    note('b.md', 'type: note\ntitre: Autre chose', 'du contenu sans rapport'),
  ]

  it('trouve par le titre et par le corps', async () => {
    const i = await index(coffre)
    expect((await i.chercher({ text: 'réunion' })).map((r) => r.entity.id)).toEqual([
      'a.md',
    ])
    expect((await i.chercher({ text: 'ordre' })).map((r) => r.entity.id)).toEqual([
      'a.md',
    ])
  })

  /**
   * `remove_diacritics 2` : chercher « reunion » doit trouver « réunion ».
   * C'est le genre de réglage qu'on croit posé et qui ne l'est pas.
   */
  it('ignore les accents, dans les deux sens', async () => {
    const i = await index(coffre)
    expect((await i.chercher({ text: 'reunion' })).map((r) => r.entity.id)).toEqual([
      'a.md',
    ])
    expect((await i.chercher({ text: 'préparer' })).map((r) => r.entity.id)).toEqual([
      'a.md',
    ])
  })

  it('cherche aussi dans les tags', async () => {
    const i = await index([note('c.md', 'type: note\ntitre: X\ntags: [veille]')])
    expect((await i.chercher({ text: 'veille' })).map((r) => r.entity.id)).toEqual([
      'c.md',
    ])
  })
})

describe('filtres', () => {
  const coffre = [
    note('a.md', 'type: action\ntitre: A\nstatut: a-faire\nprojet: p.md'),
    note('b.md', 'type: action\ntitre: B\nstatut: fait\nprojet: p.md'),
    note('p.md', 'type: projet\ntitre: P\nstatut: actif'),
  ]

  it('filtre par type et par statut', async () => {
    const i = await index(coffre)
    expect(
      (await i.chercher({ types: ['action'] })).map((r) => r.entity.id).sort(),
    ).toEqual(['a.md', 'b.md'])
    expect(
      (await i.chercher({ types: ['action'], statuts: ['a-faire'] })).map(
        (r) => r.entity.id,
      ),
    ).toEqual(['a.md'])
  })

  it('filtre par projet', async () => {
    const i = await index(coffre)
    expect(
      (await i.chercher({ project: 'p.md' })).map((r) => r.entity.id).sort(),
    ).toEqual(['a.md', 'b.md'])
  })
})

describe('rétroliens', () => {
  it('trouve qui pointe vers une note, dans les deux écritures du lien', async () => {
    const i = await index([
      note('cible.md', 'type: note\ntitre: Cible'),
      note('x.md', 'type: note\ntitre: X', 'voir [[cible]]'),
      note('y.md', 'type: note\ntitre: Y', 'voir [[cible.md]]'),
      note('z.md', 'type: note\ntitre: Z', 'rien'),
    ])
    expect((await i.retroliens('cible.md')).map((e) => e.id).sort()).toEqual([
      'x.md',
      'y.md',
    ])
  })
})

describe('mise à jour incrémentale', () => {
  it('remplace une entrée sans toucher aux autres', async () => {
    const i = await index([
      note('a.md', 'type: note\ntitre: Avant'),
      note('b.md', 'type: note\ntitre: Bee'),
    ])
    await i.majEntite(note('a.md', 'type: note\ntitre: Apres'))

    expect((await i.chercher({ text: 'apres' })).map((r) => r.entity.id)).toEqual([
      'a.md',
    ])
    // L'ancien titre ne doit plus répondre : un index FTS qui garde les deux
    // rend des résultats fantômes.
    expect(await i.chercher({ text: 'avant' })).toEqual([])
    expect((await i.chercher({ text: 'bee' })).map((r) => r.entity.id)).toEqual(['b.md'])
  })

  it('retire une entrée et ses liens', async () => {
    const i = await index([
      note('a.md', 'type: note\ntitre: A', 'voir [[b]]'),
      note('b.md', 'type: note\ntitre: B'),
    ])
    await i.without('a.md')
    expect(await i.chercher({ types: ['note'] })).toHaveLength(1)
    expect(await i.retroliens('b.md')).toEqual([])
  })
})

describe('agrégation', () => {
  it('compte par groupe', async () => {
    const i = await index([
      note('a.md', 'type: action\ntitre: A\nstatut: a-faire'),
      note('b.md', 'type: action\ntitre: B\nstatut: a-faire'),
      note('c.md', 'type: action\ntitre: C\nstatut: fait'),
    ])
    const g = await i.agreger({
      types: ['action'],
      grouperPar: 'statut',
      agregat: 'compte',
    })
    expect(g.map((x) => [x.key, x.value]).sort()).toEqual([
      ['a-faire', 2],
      ['fait', 1],
    ])
  })
})

describe('embeddings', () => {
  const v = (x: number, y: number) => new Float32Array([x, y])

  it('stocke un vecteur et le relit à l’identique', async () => {
    const i = await index([note('a.md', 'type: note\ntitre: A')])
    await i.majEmbedding('a.md', v(0.5, -0.25), 'm', '2026-03-01')
    expect(await i.etatEmbeddings()).toEqual({
      'a.md': { modele: 'm', maj: '2026-03-01' },
    })
  })

  it('remplace le vecteur d’une note déjà indexée', async () => {
    const i = await index([note('a.md', 'type: note\ntitre: A')])
    await i.majEmbedding('a.md', v(1, 0), 'm', '2026-03-01')
    await i.majEmbedding('a.md', v(0, 1), 'm2', '2026-03-02')
    expect(await i.etatEmbeddings()).toEqual({
      'a.md': { modele: 'm2', maj: '2026-03-02' },
    })
  })

  it('classe par proximité, et rend les entités', async () => {
    const i = await index([
      note('proche.md', 'type: note\ntitre: Proche'),
      note('loin.md', 'type: note\ntitre: Loin'),
    ])
    await i.majEmbedding('proche.md', v(1, 0.1), 'm', '2026-03-01')
    await i.majEmbedding('loin.md', v(-1, 0), 'm', '2026-03-01')

    const r = await i.chercherSemantique(v(1, 0))
    expect(r.map((x) => x.entity.id)).toEqual(['proche.md'])
    expect(r[0].score).toBeGreaterThan(0.9)
  })

  it('refuse plutôt que de rendre vide quand rien n’est indexé', async () => {
    const i = await index([note('a.md', 'type: note\ntitre: A')])
    await expect(i.chercherSemantique(v(1, 0))).rejects.toThrow(/aucunEmbedding/)
  })

  /**
   * Les vecteurs survivent à une reconstruction : recalculer une
   * transcription entière coûte des minutes. Seuls les orphelins partent.
   */
  it('survit à une reconstruction, sauf les orphelins', async () => {
    const i = await index([
      note('a.md', 'type: note\ntitre: A'),
      note('b.md', 'type: note\ntitre: B'),
    ])
    await i.majEmbedding('a.md', v(1, 0), 'm', '2026-03-01')
    await i.majEmbedding('b.md', v(0, 1), 'm', '2026-03-01')

    await i.rebuild([note('a.md', 'type: note\ntitre: A')])
    expect(Object.keys(await i.etatEmbeddings())).toEqual(['a.md'])
  })
})
