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
import { requeteAgregation, requeteRecherche } from './sql'
import { ErreurAffichable } from '../../domain/errors'
import {
  plusProches,
  versOctets,
  versVecteur,
} from '../../features/semantic/domain/embedding'

const PREFIXE = 'sqlite:cairn-index'

/** File name derived from the vault key, stripped of anything surprising. */
const fichierDe = (key: string): string =>
  key ? `${PREFIXE}-${key.replace(/[^a-z0-9_-]/gi, '')}.db` : `${PREFIXE}.db`
const LOT = 100

/**
 * Schema version. Since the index is entirely rebuildable from the vault
 * (ADR-0001), a version bump is settled by dropping the tables and recreating
 * them: there is no data migration to write.
 *
 * 2 — tags enter the full-text index.
 * 3 — `contexte` and `debut` columns.
 */
const VERSION_SCHEMA = 3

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
  // remove_diacritics 2: searching « reunion » finds « réunion ».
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
const ciblesLien = (lien: string): string[] =>
  lien.endsWith('.md') ? [lien, lien.slice(0, -3)] : [lien, `${lien}.md`]

export class SqliteIndex implements IndexPort {
  #db?: Database
  #key = ''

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
    const db = await Database.load(fichierDe(this.#key))
    await db.execute('CREATE TABLE IF NOT EXISTS version (n INTEGER NOT NULL)')
    const [row] = await db.select<{ n: number }[]>('SELECT n FROM version LIMIT 1')

    if (row?.n !== VERSION_SCHEMA) {
      for (const table of ['entites', 'entites_fts', 'liens', 'embeddings']) {
        const mot = table === 'entites_fts' ? 'TABLE' : 'TABLE'
        await db.execute(`DROP ${mot} IF EXISTS ${table}`)
      }
      await db.execute('DELETE FROM version')
      await db.execute('INSERT INTO version (n) VALUES ($1)', [VERSION_SCHEMA])
    }

    for (const ddl of SCHEMA) await db.execute(ddl)
    this.#db = db
    return db
  }

  async rebuild(entities: Entity[]) {
    const db = await this.#base()
    await db.execute('BEGIN')
    try {
      await db.execute('DELETE FROM entites')
      await db.execute('DELETE FROM entites_fts')
      await db.execute('DELETE FROM liens')
      for (let i = 0; i < entities.length; i += LOT) {
        await this.#insererLot(db, entities.slice(i, i + LOT))
      }
      await db.execute('COMMIT')
    } catch (e) {
      await db.execute('ROLLBACK')
      throw e
    }
    // Embeddings survive a rebuild: only orphans are purged, since recomputing
    // a whole transcript is expensive.
    await db.execute('DELETE FROM embeddings WHERE id NOT IN (SELECT id FROM entites)')
  }

  async #insererLot(db: Database, lot: Entity[]) {
    const params: unknown[] = []
    const rows = lot.map((e) => {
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
    const ftsLignes = lot.map((e) => {
      const base = ftsParams.length
      ftsParams.push(e.id, e.title, e.content, e.tags.join(' '))
      return `($${base + 1},$${base + 2},$${base + 3},$${base + 4})`
    })
    await db.execute(
      `INSERT INTO entites_fts (id,titre,contenu,tags) VALUES ${ftsLignes.join(',')}`,
      ftsParams,
    )

    for (const e of lot) {
      for (const lien of e.links) {
        for (const cible of ciblesLien(lien)) {
          await db.execute('INSERT OR IGNORE INTO liens (source,cible) VALUES ($1,$2)', [
            e.id,
            cible,
          ])
        }
      }
    }
  }

  async majEntite(entity: Entity) {
    const db = await this.#base()
    await db.execute('BEGIN')
    try {
      await this.#without(db, entity.id)
      await this.#insererLot(db, [entity])
      await db.execute('COMMIT')
    } catch (e) {
      await db.execute('ROLLBACK')
      throw e
    }
  }

  async without(id: string) {
    const db = await this.#base()
    await this.#without(db, id)
  }

  async #without(db: Database, id: string) {
    await db.execute('DELETE FROM entites WHERE id = $1', [id])
    await db.execute('DELETE FROM entites_fts WHERE id = $1', [id])
    await db.execute('DELETE FROM liens WHERE source = $1', [id])
  }

  async chercher(critere: Criterion): Promise<SearchHit[]> {
    const db = await this.#base()
    const { sql, params } = requeteRecherche(critere)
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

  async agreger(critere: AggregateCriterion): Promise<Group[]> {
    const db = await this.#base()
    const { sql, params } = requeteAgregation(critere)
    const rows = await db.select<{ key: string | null; value: number }[]>(sql, params)
    return rows.map((l) => ({ key: l.key, value: Number(l.value) }))
  }

  async retroliens(id: string): Promise<Entity[]> {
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
    modele: string,
    maj: string,
  ): Promise<void> {
    const db = await this.#base()
    await db.execute(
      `INSERT INTO embeddings (id, modele, vecteur, maj) VALUES ($1, $2, $3, $4)
       ON CONFLICT(id) DO UPDATE SET modele = $2, vecteur = $3, maj = $4`,
      [id, modele, versOctets(vecteur), maj],
    )
  }

  async etatEmbeddings(): Promise<Record<string, { modele: string; maj: string }>> {
    const db = await this.#base()
    const rows = await db.select<{ id: string; modele: string; maj: string }[]>(
      'SELECT id, modele, maj FROM embeddings',
    )
    return Object.fromEntries(rows.map((r) => [r.id, { modele: r.modele, maj: r.maj }]))
  }

  /**
   * Cosinus en force brute : quelques milliers de notes se comparent en
   * millisecondes (ADR-0005).
   *
   * Les vecteurs sont chargés d'un coup. Un index vectoriel ne commencerait à
   * payer qu'à plusieurs centaines de milliers de documents — hors de portée
   * d'un coffre personnel, et il faudrait du Rust.
   */
  async chercherSemantique(vecteur: Float32Array, limite = 20): Promise<SearchHit[]> {
    const db = await this.#base()
    const rows = await db.select<{ id: string; vecteur: number[] }[]>(
      'SELECT id, vecteur FROM embeddings',
    )
    if (!rows.length) throw new ErreurAffichable('erreur.aucunEmbedding')

    const voisins = plusProches(
      vecteur,
      rows.map((r) => ({ id: r.id, vecteur: versVecteur(r.vecteur) })),
      limite,
    )
    if (!voisins.length) return []

    const trous = voisins.map((_, i) => `$${i + 1}`).join(', ')
    const notes = await db.select<{ id: string; data: string }[]>(
      `SELECT id, donnees AS data FROM entites WHERE id IN (${trous})`,
      voisins.map((v) => v.id),
    )
    const par = new Map(notes.map((n) => [n.id, JSON.parse(n.data) as Entity]))

    // L'ordre vient du score, pas de SQL : `IN` ne le préserve pas. Et une
    // note disparue de l'index entre-temps est ignorée plutôt que rendue vide.
    const out: SearchHit[] = []
    for (const v of voisins) {
      const entity = par.get(v.id)
      if (entity) out.push({ entity, score: v.score })
    }
    return out
  }
}
