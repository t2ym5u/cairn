/**
 * `SqliteIndex`, against **real SQLite**.
 *
 * `node:sqlite` stands in for `plugin-sql`: same engine, FTS5 included.
 * Simulating the database would have tested the imitation rather than the
 * schema — and it is the schema, the queries and the accent folding that break
 * silently.
 *
 * The index is rebuildable (ADR-0001): nothing here checks that it survives,
 * only that it answers correctly.
 */
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toEntity } from '../../domain/frontmatter'
import type { Entity } from '../../domain/types'
import { lacks } from '../../domain/bulk'

/* ------------------------------- `plugin-sql` au-dessus de `node:sqlite` */

let rawOne: DatabaseSync

/**
 * `plugin-sql` numbers its parameters (`$1`), `node:sqlite` wants them
 * positional. The same `$n` can come back several times — in an `UPSERT`
 * notably — so the list is rebuilt in order of occurrence.
 */
function place(sql: string, params: unknown[]): [string, unknown[]] {
  const ordered: unknown[] = []
  const out = sql.replace(/\$(\d+)/g, (_m, n: string) => {
    ordered.push(params[Number(n) - 1])
    return '?'
  })
  return [out, ordered]
}

const readable = (v: unknown) =>
  v instanceof Uint8Array ? [...v] : v === undefined ? null : v

vi.mock('@tauri-apps/plugin-sql', () => ({
  default: {
    load: async () => ({
      execute: async (sql: string, params: unknown[] = []) => {
        const [q, p] = place(sql, params)
        rawOne.prepare(q).run(...(p.map(toSql) as never[]))
      },
      select: async (sql: string, params: unknown[] = []) => {
        const [q, p] = place(sql, params)
        return rawOne
          .prepare(q)
          .all(...(p.map(toSql) as never[]))
          .map((r: Record<string, unknown>) =>
            Object.fromEntries(Object.entries(r).map(([k, v]) => [k, readable(v)])),
          )
      },
    }),
  },
}))

/** Byte arrays travel as BLOBs; everything else as it stands. */
const toSql = (v: unknown) =>
  Array.isArray(v) ? new Uint8Array(v as number[]) : (v as never)

const { SqliteIndex } = await import('./index-sqlite')

const note = (id: string, front: string, corps = ''): Entity =>
  toEntity(id, `---\n${front}\n---\n${corps}`, '2026-01-01')

async function index(entities: Entity[]) {
  const i = new SqliteIndex()
  await i.utiliser('test')
  await i.rebuild(entities)
  return i
}

beforeEach(() => {
  rawOne = new DatabaseSync(':memory:')
})

/* ------------------------------------------------------------------ tests */

describe('recherche plein texte', () => {
  const vault = [
    note(
      'a.md',
      'type: action\ntitre: Préparer la réunion\nstatut: a-faire',
      'ordre du jour',
    ),
    note('b.md', 'type: note\ntitre: Autre chose', 'du contenu sans rapport'),
  ]

  it('finds by title and by body', async () => {
    const i = await index(vault)
    expect((await i.chercher({ text: 'réunion' })).map((r) => r.entity.id)).toEqual([
      'a.md',
    ])
    expect((await i.chercher({ text: 'ordre' })).map((r) => r.entity.id)).toEqual([
      'a.md',
    ])
  })

  /**
   * `remove_diacritics 2`: searching « reunion » must find « réunion ».
   * The kind of setting one believes is set, and is not.
   */
  it('ignores accents, in both directions', async () => {
    const i = await index(vault)
    expect((await i.chercher({ text: 'reunion' })).map((r) => r.entity.id)).toEqual([
      'a.md',
    ])
    expect((await i.chercher({ text: 'préparer' })).map((r) => r.entity.id)).toEqual([
      'a.md',
    ])
  })

  it('searches the tags too', async () => {
    const i = await index([note('c.md', 'type: note\ntitre: X\ntags: [veille]')])
    expect((await i.chercher({ text: 'veille' })).map((r) => r.entity.id)).toEqual([
      'c.md',
    ])
  })
})

describe('filtres', () => {
  const vault = [
    note('a.md', 'type: action\ntitre: A\nstatut: a-faire\nprojet: p.md'),
    note('b.md', 'type: action\ntitre: B\nstatut: fait\nprojet: p.md'),
    note('p.md', 'type: projet\ntitre: P\nstatut: actif'),
  ]

  it('filters by type and by status', async () => {
    const i = await index(vault)
    expect(
      (await i.chercher({ types: ['action'] })).map((r) => r.entity.id).sort(),
    ).toEqual(['a.md', 'b.md'])
    expect(
      (await i.chercher({ types: ['action'], statuts: ['a-faire'] })).map(
        (r) => r.entity.id,
      ),
    ).toEqual(['a.md'])
  })

  it('filters by project', async () => {
    const i = await index(vault)
    expect(
      (await i.chercher({ project: 'p.md' })).map((r) => r.entity.id).sort(),
    ).toEqual(['a.md', 'b.md'])
  })
})

describe('sans:', () => {
  const vault = [
    note('a.md', 'type: action\ntitre: A'),
    note('b.md', 'type: action\ntitre: B\nprojet: p.md\necheance: 2026-11-01'),
    note('n.md', 'type: note\ntitre: N'),
    note('r.md', 'type: reunion\ntitre: R\nprojets:\n  - p.md'),
    note('s.md', 'type: reunion\ntitre: S'),
    note('p.md', 'type: projet\ntitre: P'),
    note('m.md', 'type: personne\ntitre: M'),
    note('_modeles/cr.md', 'type: note\ntitre: Compte rendu'),
  ]
  const ids = async (sans: ('projet' | 'echeance')[]) =>
    (await (await index(vault)).chercher({ sans })).map((r) => r.entity.id).sort()

  /**
   * A meeting keeps its subjects in `projets`, a list the `projet` column
   * never holds: read from the column alone, every attached meeting counted
   * as unattached.
   */
  it('finds what could carry a subject and does not', async () => {
    expect(await ids(['projet'])).toEqual(['a.md', 'n.md', 's.md'])
  })

  it('finds what could carry a due date and does not', async () => {
    expect(await ids(['echeance'])).toEqual(['a.md', 'p.md'])
  })

  it('says what lacks() says, which the in-memory index uses', async () => {
    for (const f of ['projet', 'echeance'] as const) {
      expect(await ids([f])).toEqual(
        vault
          .filter((e) => lacks(e, f))
          .map((e) => e.id)
          .sort(),
      )
    }
  })
})

describe('backlinks', () => {
  it('finds who points at a note, in both spellings of the link', async () => {
    const i = await index([
      note('cible.md', 'type: note\ntitre: Cible'),
      note('x.md', 'type: note\ntitre: X', 'voir [[cible]]'),
      note('y.md', 'type: note\ntitre: Y', 'voir [[cible.md]]'),
      note('z.md', 'type: note\ntitre: Z', 'rien'),
    ])
    expect((await i.backlinks('cible.md')).map((e) => e.id).sort()).toEqual([
      'x.md',
      'y.md',
    ])
  })
})

describe('incremental update', () => {
  it('replaces one entry without touching the others', async () => {
    const i = await index([
      note('a.md', 'type: note\ntitre: Avant'),
      note('b.md', 'type: note\ntitre: Bee'),
    ])
    await i.majEntite(note('a.md', 'type: note\ntitre: Apres'))

    expect((await i.chercher({ text: 'apres' })).map((r) => r.entity.id)).toEqual([
      'a.md',
    ])
    // The old title must no longer answer: an FTS index that keeps both
    // returns phantom results.
    expect(await i.chercher({ text: 'avant' })).toEqual([])
    expect((await i.chercher({ text: 'bee' })).map((r) => r.entity.id)).toEqual(['b.md'])
  })

  it('removes an entry and its links', async () => {
    const i = await index([
      note('a.md', 'type: note\ntitre: A', 'voir [[b]]'),
      note('b.md', 'type: note\ntitre: B'),
    ])
    await i.without('a.md')
    expect(await i.chercher({ types: ['note'] })).toHaveLength(1)
    expect(await i.backlinks('b.md')).toEqual([])
  })
})

describe('aggregation', () => {
  it('counts by group', async () => {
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

  it('stores a vector and reads it back identical', async () => {
    const i = await index([note('a.md', 'type: note\ntitre: A')])
    await i.majEmbedding('a.md', v(0.5, -0.25), 'm', '2026-03-01')
    expect(await i.etatEmbeddings()).toEqual({
      'a.md': { model: 'm', maj: '2026-03-01' },
    })
  })

  it('replaces the vector of an already indexed note', async () => {
    const i = await index([note('a.md', 'type: note\ntitre: A')])
    await i.majEmbedding('a.md', v(1, 0), 'm', '2026-03-01')
    await i.majEmbedding('a.md', v(0, 1), 'm2', '2026-03-02')
    expect(await i.etatEmbeddings()).toEqual({
      'a.md': { model: 'm2', maj: '2026-03-02' },
    })
  })

  it('ranks by closeness, and returns the entities', async () => {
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

  it('finds the notes closest to a note, from its stored vector', async () => {
    const i = await index([
      note('ici.md', 'type: note\ntitre: Ici'),
      note('proche.md', 'type: note\ntitre: Proche'),
      note('loin.md', 'type: note\ntitre: Loin'),
    ])
    await i.majEmbedding('ici.md', v(1, 0), 'm', '2026-03-01')
    await i.majEmbedding('proche.md', v(1, 0.1), 'm', '2026-03-01')
    await i.majEmbedding('loin.md', v(-1, 0), 'm', '2026-03-01')

    // The note itself is not its own neighbour, and the far one is below the threshold.
    expect((await i.proches('ici.md'))?.map((x) => x.entity.id)).toEqual(['proche.md'])
  })

  it('tells a note without a vector from a note without neighbours', async () => {
    const i = await index([note('a.md', 'type: note\ntitre: A')])
    expect(await i.proches('a.md')).toBeNull()
    await i.majEmbedding('a.md', v(1, 0), 'm', '2026-03-01')
    expect(await i.proches('a.md')).toEqual([])
  })

  it('refuses rather than returning empty when nothing is indexed', async () => {
    const i = await index([note('a.md', 'type: note\ntitre: A')])
    await expect(i.chercherSemantique(v(1, 0))).rejects.toThrow(/error\.noEmbedding/)
  })

  /**
   * The vectors survive a rebuild: recomputing a whole transcription costs
   * minutes. Only the orphans go.
   */
  it('survives a rebuild, except the orphans', async () => {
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

describe('writing from two places at once', () => {
  /**
   * Saving a note writes the file; the vault watcher sees the file change and
   * asks for the index to be updated — while the save's own update is still
   * running. Without the queue, the two interleave: `majEntite` deletes a
   * note's rows and re-inserts them, so two of them crossing leave a
   * duplicated row or none at all.
   *
   * **What this cannot test** is the reason the transactions were removed.
   * The mock above drives one `node:sqlite` connection; the real plugin runs
   * each statement on a connection taken from a pool of ten. That difference
   * is invisible here by construction, and it is what the comment at the top
   * of `index-sqlite.ts` is for.
   */
  it('serialises writes that arrive together', async () => {
    const i = new SqliteIndex()
    await i.utiliser('test')
    await i.rebuild([])

    await expect(
      Promise.all([
        i.majEntite(note('a.md', 'type: note\ntitre: A')),
        i.majEntite(note('b.md', 'type: note\ntitre: B')),
        i.rebuild([note('c.md', 'type: note\ntitre: C')]),
        i.without('a.md'),
      ]),
    ).resolves.toBeDefined()
  })

  /** A write that throws must not wedge the queue behind it. */
  it('keeps going after one of them fails', async () => {
    const i = new SqliteIndex()
    await i.utiliser('test')
    await i.rebuild([])

    const cassee = i.majEntite({
      ...note('x.md', 'type: note\ntitre: X'),
      tags: null as never,
    })
    await expect(cassee).rejects.toBeDefined()

    await i.majEntite(note('y.md', 'type: note\ntitre: Y'))
    expect((await i.chercher({ text: 'Y' })).map((r) => r.entity.id)).toEqual(['y.md'])
  })
})
