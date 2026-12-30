/**
 * SQLite index (ADR-0001): entirely rebuildable from the vault, holding no
 * critical state of its own.
 *
 * The schema is created from TypeScript rather than through `plugin-sql`'s
 * migrations, which are declared on the Rust side (ADR-0005). Every statement
 * is idempotent.
 */
import Database from '@tauri-apps/plugin-sql'
import type { Entity } from '../../domain/types'
import type {
  QueryField,
  Criterion,
  AggregateCriterion,
  Group,
  IndexPort,
  SearchHit,
} from '../../ports'
import { readField } from '../../domain/fields'
import { aggregateQuery, searchQuery } from './sql'
import { DisplayableError } from '../../domain/errors'
import { nearest, toBytes, toVector } from '../../features/semantic/domain/embedding'

const PREFIX = 'sqlite:cairn-index'

/** File name derived from the vault key, stripped of anything surprising. */
const fileOf = (key: string): string =>
  key ? `${PREFIX}-${key.replace(/[^a-z0-9_-]/gi, '')}.db` : `${PREFIX}.db`
const LOT = 100

/**
 * Schema version. Since the index is entirely rebuildable from the vault
 * (ADR-0001), a version bump is settled by dropping the tables and recreating
 * them: there is no data migration to write.
 *
 * 2 — tags enter the full-text index.
 * 3 — `contexte` and `debut` columns.
 */
const SCHEMA_VERSION = 3

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS entites (
     id TEXT PRIMARY KEY,
     type TEXT NOT NULL,
     titre TEXT NOT NULL,
     cree TEXT, modifie TEXT,
     projet TEXT, statut TEXT, debut TEXT, echeance TEXT, origine TEXT, date TEXT,
     contexte TEXT,
     tags TEXT NOT NULL DEFAULT '[]',
     contenu TEXT NOT NULL DEFAULT '',
     donnees TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_entites_type ON entites(type)`,
  `CREATE INDEX IF NOT EXISTS idx_entites_projet ON entites(projet)`,
  `CREATE INDEX IF NOT EXISTS idx_entites_statut ON entites(statut)`,
  `CREATE INDEX IF NOT EXISTS idx_entites_contexte ON entites(contexte)`,
  `CREATE INDEX IF NOT EXISTS idx_entites_modifie ON entites(modifie)`,
  /**
   * Brute-force cosine: a few thousand notes compare in milliseconds
   * (ADR-0005).
   *
   * The vectors are loaded in one go. A vector index would only start paying
   * off at several hundred thousand documents — out of reach for a personal
   * vault, and it would take Rust.
   */
  // Tags are indexed with the rest: searching « documentation » must surface
  // the notes carrying that tag, not only those that mention the word.
  `CREATE VIRTUAL TABLE IF NOT EXISTS entites_fts USING fts5(
     id UNINDEXED, titre, contenu, tags,
     tokenize = "unicode61 remove_diacritics 2"
   )`,
  `CREATE TABLE IF NOT EXISTS liens (
     source TEXT NOT NULL, cible TEXT NOT NULL,
     PRIMARY KEY (source, cible)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_liens_cible ON liens(cible)`,
  // No sqlite-vec (ADR-0005): vectors as BLOBs, cosine computed in TypeScript.
  `CREATE TABLE IF NOT EXISTS embeddings (
     id TEXT PRIMARY KEY, modele TEXT NOT NULL,
     vecteur BLOB NOT NULL, maj TEXT NOT NULL
   )`,
]

/**
 * Reads an entity field named by its **query** vocabulary.
 *
 * Indispensable, and it had been lost: the columns are named after what the
 * user types — `projet`, `statut` — while the entity's own fields are
 * English. Reading `e['projet']` yielded `undefined`, so every column but the
 * identifier, the type, the title and the dates was indexed as NULL — and
 * every filter on them silently matched nothing. `FIELD_TO_CODE` is the one
 * place that translation is allowed to happen.
 */
const field = (e: Entity, champ: QueryField): string | null => {
  const v = readField(e, champ)
  return v === undefined || v === null ? null : String(v)
}

/** A link may target `notes/x.md` or `notes/x`: both forms are indexed. */
const linkTargets = (link: string): string[] =>
  link.endsWith('.md') ? [link, link.slice(0, -3)] : [link, `${link}.md`]

/**
 * **No transactions, and it is not an oversight.**
 *
 * `tauri-plugin-sql` runs every statement through `pool.execute()`, which
 * takes a connection from an sqlx pool — ten of them by default — and gives
 * it back when the statement ends. A `BEGIN` and its `COMMIT` therefore land
 * on whichever connections happen to be free, and not necessarily the same
 * one. The two failures that followed from it say exactly that: « cannot
 * start a transaction within a transaction » when two `BEGIN`s meet on one
 * connection, « cannot commit - no transaction is active » when the `COMMIT`
 * lands on a connection that never saw the `BEGIN`.
 *
 * There is no way round it from here: the plugin exposes no transaction API
 * and no way to pin a connection, and a multi-statement string cannot be
 * used either, since every one of our writes carries bound parameters and
 * sqlx prepares those one statement at a time.
 *
 * What makes this acceptable rather than merely unavoidable is ADR-0001: the
 * index is **rebuilt from the vault**, which is the only truth. A write
 * interrupted halfway leaves the index wrong, not the notes — and the repair
 * is a rebuild, which already happens when a vault is opened.
 */
export class SqliteIndex implements IndexPort {
  #db?: Database
  #key = ''

  /**
   * One write at a time.
   *
   * `tauri-plugin-sql` hands out one connection per database URL, and SQLite
   * allows one transaction per connection. Two writes in flight is not an
   * exotic case here — it is the ordinary one: saving a note writes the file,
   * the vault watcher sees the file change and asks for the index to be
   * updated, and that update can start while the first is still inside its
   * `BEGIN`. The second one then fails with « cannot start a transaction
   * within a transaction », and because its `COMMIT` never runs, the
   * connection is left inside an open transaction and **every later write
   * fails too**.
   *
   * Same shape as the queue in `DenoRunner`, and for the same reason: a
   * resource that cannot be shared is serialised rather than guarded by
   * hoping no one else shows up.
   *
   * **It also carries what a transaction used to.** See the note on
   * atomicity below: there is none left, so the ordering this queue gives is
   * the only thing keeping `majEntite`'s delete and insert from interleaving
   * with another write of the same note — which would leave a duplicated row
   * or none at all.
   */
  #writes: Promise<unknown> = Promise.resolve()

  /**
   * Switches to another vault's index.
   *
   * The current database is closed: leaving two indexes open would let writes
   * drift away from the vault actually on screen.
   */
  async utiliser(key: string) {
    if (key === this.#key) return
    try {
      await this.#db?.close()
    } catch {
      // Already closed: nothing to do.
    }
    this.#db = undefined
    this.#key = key
  }

  async #base(): Promise<Database> {
    if (this.#db) return this.#db
    const db = await Database.load(fileOf(this.#key))
    await db.execute('CREATE TABLE IF NOT EXISTS version (n INTEGER NOT NULL)')
    const [row] = await db.select<{ n: number }[]>('SELECT n FROM version LIMIT 1')

    if (row?.n !== SCHEMA_VERSION) {
      for (const table of ['entites', 'entites_fts', 'liens', 'embeddings']) {
        const word = table === 'entites_fts' ? 'TABLE' : 'TABLE'
        await db.execute(`DROP ${word} IF EXISTS ${table}`)
      }
      await db.execute('DELETE FROM version')
      await db.execute('INSERT INTO version (n) VALUES ($1)', [SCHEMA_VERSION])
    }

    for (const ddl of SCHEMA) await db.execute(ddl)
    this.#db = db
    return db
  }

  /**
   * Queues a write behind the ones already in flight.
   *
   * The work runs whether the previous one succeeded or failed: a write that
   * throws must not wedge the queue behind it.
   */
  #serialise<T>(work: () => Promise<T>): Promise<T> {
    const next = this.#writes.then(work, work)
    this.#writes = next.catch(() => undefined)
    return next
  }

  rebuild(entities: Entity[]) {
    return this.#serialise(() => this.#rebuild(entities))
  }

  async #rebuild(entities: Entity[]) {
    const db = await this.#base()
    await db.execute('DELETE FROM entites')
    await db.execute('DELETE FROM entites_fts')
    await db.execute('DELETE FROM liens')
    for (let i = 0; i < entities.length; i += LOT) {
      await this.#insererLot(db, entities.slice(i, i + LOT))
    }
    // Embeddings survive a rebuild: only orphans are purged, since recomputing
    // a whole transcript is expensive.
    await db.execute('DELETE FROM embeddings WHERE id NOT IN (SELECT id FROM entites)')
  }

  async #insererLot(db: Database, batch: Entity[]) {
    const params: unknown[] = []
    const rows = batch.map((e) => {
      const base = params.length
      params.push(
        e.id,
        e.type,
        e.title,
        e.created,
        e.modified,
        field(e, 'projet'),
        field(e, 'statut'),
        field(e, 'debut'),
        field(e, 'echeance'),
        field(e, 'origine'),
        field(e, 'date'),
        field(e, 'contexte'),
        JSON.stringify(e.tags),
        e.content,
        JSON.stringify(e),
      )
      return `(${Array.from({ length: 15 }, (_, k) => `$${base + k + 1}`).join(',')})`
    })
    await db.execute(
      `INSERT INTO entites (id,type,titre,cree,modifie,projet,statut,debut,echeance,origine,date,contexte,tags,contenu,donnees)
       VALUES ${rows.join(',')}`,
      params,
    )

    const ftsParams: unknown[] = []
    const ftsRows = batch.map((e) => {
      const base = ftsParams.length
      ftsParams.push(e.id, e.title, e.content, e.tags.join(' '))
      return `($${base + 1},$${base + 2},$${base + 3},$${base + 4})`
    })
    await db.execute(
      `INSERT INTO entites_fts (id,titre,contenu,tags) VALUES ${ftsRows.join(',')}`,
      ftsParams,
    )

    for (const e of batch) {
      for (const link of e.links) {
        for (const target of linkTargets(link)) {
          await db.execute('INSERT OR IGNORE INTO liens (source,cible) VALUES ($1,$2)', [
            e.id,
            target,
          ])
        }
      }
    }
  }

  majEntite(entity: Entity) {
    return this.#serialise(async () => {
      const db = await this.#base()
      await this.#without(db, entity.id)
      await this.#insererLot(db, [entity])
    })
  }

  without(id: string) {
    return this.#serialise(async () => {
      const db = await this.#base()
      await this.#without(db, id)
    })
  }

  async #without(db: Database, id: string) {
    await db.execute('DELETE FROM entites WHERE id = $1', [id])
    await db.execute('DELETE FROM entites_fts WHERE id = $1', [id])
    await db.execute('DELETE FROM liens WHERE source = $1', [id])
  }

  async chercher(criterion: Criterion): Promise<SearchHit[]> {
    const db = await this.#base()
    const { sql, params } = searchQuery(criterion)
    const rows = await db.select<{ data: string; score: number; extracted: string }[]>(
      sql,
      params,
    )
    return rows.map((l) => ({
      entity: JSON.parse(l.data) as Entity,
      score: l.score,
      extracted: l.extracted || undefined,
    }))
  }

  async agreger(criterion: AggregateCriterion): Promise<Group[]> {
    const db = await this.#base()
    const { sql, params } = aggregateQuery(criterion)
    const rows = await db.select<{ key: string | null; value: number }[]>(sql, params)
    return rows.map((l) => ({ key: l.key, value: Number(l.value) }))
  }

  async backlinks(id: string): Promise<Entity[]> {
    const db = await this.#base()
    const rows = await db.select<{ data: string }[]>(
      `SELECT e.donnees AS data FROM liens l
       JOIN entites e ON e.id = l.source
       WHERE l.cible = $1 ORDER BY e.modifie DESC`,
      [id],
    )
    return rows.map((l) => JSON.parse(l.data) as Entity)
  }

  async majEmbedding(
    id: string,
    vecteur: Float32Array,
    model: string,
    maj: string,
  ): Promise<void> {
    const db = await this.#base()
    await db.execute(
      `INSERT INTO embeddings (id, modele, vecteur, maj) VALUES ($1, $2, $3, $4)
       ON CONFLICT(id) DO UPDATE SET modele = $2, vecteur = $3, maj = $4`,
      [id, model, toBytes(vecteur), maj],
    )
  }

  async etatEmbeddings(): Promise<Record<string, { model: string; maj: string }>> {
    const db = await this.#base()
    const rows = await db.select<{ id: string; model: string; maj: string }[]>(
      'SELECT id, modele AS model, maj FROM embeddings',
    )
    return Object.fromEntries(rows.map((r) => [r.id, { model: r.model, maj: r.maj }]))
  }

  // The order comes from the score, not from SQL: `IN` does not preserve it.
  async chercherSemantique(vecteur: Float32Array, limite = 20): Promise<SearchHit[]> {
    const db = await this.#base()
    const rows = await db.select<{ id: string; vecteur: number[] }[]>(
      'SELECT id, vecteur FROM embeddings',
    )
    if (!rows.length) throw new DisplayableError('error.noEmbedding')

    const neighbours = nearest(
      vecteur,
      rows.map((r) => ({ id: r.id, vecteur: toVector(r.vecteur) })),
      limite,
    )
    return this.#hits(db, neighbours)
  }

  async proches(id: string, limite = 5): Promise<SearchHit[] | null> {
    const db = await this.#base()
    const own = await db.select<{ vecteur: number[] }[]>(
      'SELECT vecteur FROM embeddings WHERE id = $1',
      [id],
    )
    if (!own.length) return null
    const rows = await db.select<{ id: string; vecteur: number[] }[]>(
      'SELECT id, vecteur FROM embeddings WHERE id <> $1',
      [id],
    )
    const neighbours = nearest(
      toVector(own[0].vecteur),
      rows.map((r) => ({ id: r.id, vecteur: toVector(r.vecteur) })),
      limite,
    )
    return this.#hits(db, neighbours)
  }

  /** Neighbours to entities, in the score's order: `IN` does not preserve it. */
  async #hits(
    db: Database,
    neighbours: { id: string; score: number }[],
  ): Promise<SearchHit[]> {
    if (!neighbours.length) return []
    const gaps = neighbours.map((_, i) => `$${i + 1}`).join(', ')
    const notes = await db.select<{ id: string; data: string }[]>(
      `SELECT id, donnees AS data FROM entites WHERE id IN (${gaps})`,
      neighbours.map((v) => v.id),
    )
    const par = new Map(notes.map((n) => [n.id, JSON.parse(n.data) as Entity]))

    // A note gone from the index meanwhile is skipped, not returned empty.
    const out: SearchHit[] = []
    for (const v of neighbours) {
      const entity = par.get(v.id)
      if (entity) out.push({ entity, score: v.score })
    }
    return out
  }
}
