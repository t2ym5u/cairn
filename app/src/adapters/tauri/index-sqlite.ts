/**
 * Index SQLite (ADR-0001) : reconstructible intégralement depuis le coffre,
 * ne détient aucun état critique.
 *
 * Le schéma est créé depuis TypeScript et non par les migrations de
 * `plugin-sql`, celles-ci se déclarant côté Rust (ADR-0005). Toutes les
 * instructions sont idempotentes.
 */
import Database from '@tauri-apps/plugin-sql'
import type { Entity } from '../../domain/types'
import type {
  Critere,
  CritereAgrege,
  Groupe,
  IndexPort,
  Resultat,
} from '../../ports'
import { requeteAgregation, requeteRecherche } from './sql'

const PREFIXE = 'sqlite:cairn-index'

/** Nom de fichier dérivé de la clé du coffre, sans caractère surprenant. */
const fichierDe = (cle: string): string =>
  cle ? `${PREFIXE}-${cle.replace(/[^a-z0-9_-]/gi, '')}.db` : `${PREFIXE}.db`
const LOT = 100

/**
 * Version du schéma. L'index étant intégralement reconstructible depuis le
 * coffre (ADR-0001), un changement de version se règle en supprimant les tables
 * et en les recréant : aucune migration de données à écrire.
 *
 * 2 — les tags entrent dans l'index plein texte.
 * 3 — colonnes `contexte` et `debut`.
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
  // remove_diacritics 2 : « meeting » retrouve « réunion ».
  // Les tags sont indexés avec le reste : chercher « documentation » doit
  // remonter les notes qui portent ce tag, pas seulement celles qui le citent.
  `CREATE VIRTUAL TABLE IF NOT EXISTS entites_fts USING fts5(
     id UNINDEXED, titre, contenu, tags,
     tokenize = "unicode61 remove_diacritics 2"
   )`,
  `CREATE TABLE IF NOT EXISTS liens (
     source TEXT NOT NULL, cible TEXT NOT NULL,
     PRIMARY KEY (source, cible)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_liens_cible ON liens(cible)`,
  // Pas de sqlite-vec (ADR-0005) : vecteurs en BLOB, cosinus calculé en TS.
  `CREATE TABLE IF NOT EXISTS embeddings (
     id TEXT PRIMARY KEY, modele TEXT NOT NULL,
     vecteur BLOB NOT NULL, maj TEXT NOT NULL
   )`,
]

const champ = (e: Entity, nom: string): string | null => {
  const v = (e as unknown as Record<string, unknown>)[nom]
  return v === undefined || v === null ? null : String(v)
}

/** Un lien peut viser `notes/x.md` ou `notes/x` : on indexe les deux formes. */
const ciblesLien = (lien: string): string[] =>
  lien.endsWith('.md') ? [lien, lien.slice(0, -3)] : [lien, `${lien}.md`]

export class SqliteIndex implements IndexPort {
  #db?: Database
  #cle = ''

  /**
   * Bascule vers l'index d'un autre coffre.
   *
   * La base courante est fermée : laisser deux index ouverts ferait diverger
   * les écritures du coffre réellement affiché.
   */
  async utiliser(cle: string) {
    if (cle === this.#cle) return
    try {
      await this.#db?.close()
    } catch {
      // Base déjà fermée : rien à faire.
    }
    this.#db = undefined
    this.#cle = cle
  }

  async #base(): Promise<Database> {
    if (this.#db) return this.#db
    const db = await Database.load(fichierDe(this.#cle))
    await db.execute('CREATE TABLE IF NOT EXISTS version (n INTEGER NOT NULL)')
    const [ligne] = await db.select<{ n: number }[]>('SELECT n FROM version LIMIT 1')

    if (ligne?.n !== VERSION_SCHEMA) {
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

  async reconstruire(entites: Entity[]) {
    const db = await this.#base()
    await db.execute('BEGIN')
    try {
      await db.execute('DELETE FROM entites')
      await db.execute('DELETE FROM entites_fts')
      await db.execute('DELETE FROM liens')
      for (let i = 0; i < entites.length; i += LOT) {
        await this.#insererLot(db, entites.slice(i, i + LOT))
      }
      await db.execute('COMMIT')
    } catch (e) {
      await db.execute('ROLLBACK')
      throw e
    }
    // Les embeddings survivent à une reconstruction : on ne purge que les
    // orphelins, recalculer une transcription entière coûte cher.
    await db.execute(
      'DELETE FROM embeddings WHERE id NOT IN (SELECT id FROM entites)',
    )
  }

  async #insererLot(db: Database, lot: Entity[]) {
    const params: unknown[] = []
    const lignes = lot.map((e) => {
      const base = params.length
      params.push(
        e.id, e.type, e.title, e.created, e.modified,
        champ(e, 'projet'), champ(e, 'statut'), champ(e, 'debut'), champ(e, 'echeance'),
        champ(e, 'origine'), champ(e, 'date'), champ(e, 'contexte'),
        JSON.stringify(e.tags), e.content, JSON.stringify(e),
      )
      return `(${Array.from({ length: 15 }, (_, k) => `$${base + k + 1}`).join(',')})`
    })
    await db.execute(
      `INSERT INTO entites (id,type,titre,cree,modifie,projet,statut,debut,echeance,origine,date,contexte,tags,contenu,donnees)
       VALUES ${lignes.join(',')}`,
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
          await db.execute(
            'INSERT OR IGNORE INTO liens (source,cible) VALUES ($1,$2)',
            [e.id, cible],
          )
        }
      }
    }
  }

  async majEntite(entite: Entity) {
    const db = await this.#base()
    await db.execute('BEGIN')
    try {
      await this.#retirer(db, entite.id)
      await this.#insererLot(db, [entite])
      await db.execute('COMMIT')
    } catch (e) {
      await db.execute('ROLLBACK')
      throw e
    }
  }

  async retirer(id: string) {
    const db = await this.#base()
    await this.#retirer(db, id)
  }

  async #retirer(db: Database, id: string) {
    await db.execute('DELETE FROM entites WHERE id = $1', [id])
    await db.execute('DELETE FROM entites_fts WHERE id = $1', [id])
    await db.execute('DELETE FROM liens WHERE source = $1', [id])
  }

  async chercher(critere: Critere): Promise<Resultat[]> {
    const db = await this.#base()
    const { sql, params } = requeteRecherche(critere)
    const lignes = await db.select<{ donnees: string; score: number; extrait: string }[]>(
      sql,
      params,
    )
    return lignes.map((l) => ({
      entite: JSON.parse(l.donnees) as Entity,
      score: l.score,
      extrait: l.extrait || undefined,
    }))
  }

  async agreger(critere: CritereAgrege): Promise<Groupe[]> {
    const db = await this.#base()
    const { sql, params } = requeteAgregation(critere)
    const lignes = await db.select<{ cle: string | null; valeur: number }[]>(sql, params)
    return lignes.map((l) => ({ cle: l.cle, valeur: Number(l.valeur) }))
  }

  async retroliens(id: string): Promise<Entity[]> {
    const db = await this.#base()
    const lignes = await db.select<{ donnees: string }[]>(
      `SELECT e.donnees AS donnees FROM liens l
       JOIN entites e ON e.id = l.source
       WHERE l.cible = $1 ORDER BY e.modifie DESC`,
      [id],
    )
    return lignes.map((l) => JSON.parse(l.donnees) as Entity)
  }

  /** Cosinus en force brute : quelques milliers de notes se comparent en ms (ADR-0005). */
  async chercherSemantique(texte: string, limite = 20): Promise<Resultat[]> {
    void texte
    void limite
    const db = await this.#base()
    const [{ n }] = await db.select<{ n: number }[]>('SELECT COUNT(*) AS n FROM embeddings')
    if (!n) {
      throw new Error(
        'Aucun embedding calculé. La recherche sémantique exige Ollama, pas encore câblé.',
      )
    }
    throw new Error('Recherche sémantique : calcul des embeddings pas encore câblé.')
  }
}

/** Reconstruit un vecteur depuis un BLOB SQLite, rendu en tableau d'octets. */
export const versVecteur = (octets: number[]): Float32Array =>
  new Float32Array(new Uint8Array(octets).buffer)

export function cosinus(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return 0
  let produit = 0
  let normeA = 0
  let normeB = 0
  for (let i = 0; i < a.length; i++) {
    produit += a[i] * b[i]
    normeA += a[i] * a[i]
    normeB += b[i] * b[i]
  }
  const d = Math.sqrt(normeA) * Math.sqrt(normeB)
  return d === 0 ? 0 : produit / d
}
