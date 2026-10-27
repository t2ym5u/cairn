/**
 * Builds the SQL from a `Criterion`.
 *
 * `Criterion` is written by hand in the user's notes (ADR-0006): **no value from
 * the criteria may ever be concatenated into the SQL**. Field names go through
 * a closed lookup table, values through bound parameters.
 */
import { MARQUE_DEBUT, MARQUE_FIN } from '../../domain/search'
import type {
  Aggregate,
  QueryField,
  Criterion,
  AggregateCriterion,
  Sort,
} from '../../ports'
import { ErreurAffichable } from '../../domain/errors'

/** Closed field → column mapping. Any unknown field is rejected. */
const COLUMN: Record<QueryField, string> = {
  type: 'e.type',
  titre: 'e.titre',
  statut: 'e.statut',
  projet: 'e.projet',
  origine: 'e.origine',
  contexte: 'e.contexte',
  debut: 'e.debut',
  echeance: 'e.echeance',
  date: 'e.date',
  cree: 'e.cree',
  modifie: 'e.modifie',
}

const column = (c: QueryField): string => {
  const col = COLUMN[c]
  if (!col) throw new ErreurAffichable('erreur.unknownField', { champ: String(c) })
  return col
}

/** A term in double quotes, which neutralises FTS5 syntax. */
const quote = (t: string) => `"${t.replace(/"/g, '""')}"`

/**
 * Turns what the user typed into an FTS5 query.
 *
 * A small grammar, deliberately close to what one types without thinking:
 *
 * - `word` — a term, matched by prefix; several words are combined with AND;
 * - `"a phrase"` — exact expression, no prefix matching;
 * - `-word` — exclusion.
 *
 * **Everything is quoted before it reaches SQLite**: an `OR`, `NEAR`, `*` or
 * `:` typed by the user is text, never an operator.
 */
export function toFts(text: string): string {
  const positives: string[] = []
  const negatives: string[] = []

  // Quoted phrases first, then the remaining words.
  const tokens = text.match(/-?"[^"]*"|\S+/g) ?? []
  for (const token of tokens) {
    const excluded = token.startsWith('-')
    const nu = excluded ? token.slice(1) : token
    if (!nu) continue

    if (nu.startsWith('"')) {
      const phrase = nu.replace(/^"|"$/g, '').trim()
      if (phrase) (excluded ? negatives : positives).push(quote(phrase))
    } else {
      // Prefix matching applies to positive terms only: excluding a prefix
      // would rule out far more than the user means to.
      ;(excluded ? negatives : positives).push(excluded ? quote(nu) : `${quote(nu)}*`)
    }
  }

  if (!positives.length) {
    // FTS5 rejects a purely negative query; with no positive term there is
    // nothing for the exclusions to subtract from.
    return negatives.length ? '' : ''
  }
  const requete = positives.join(' AND ')
  return negatives.length ? `${requete} NOT (${negatives.join(' OR ')})` : requete
}

export interface Fragment {
  sql: string
  params: unknown[]
}

/** Builds the WHERE clause shared by searches and aggregations. */
function filtres(c: Criterion, params: unknown[]): string[] {
  const clauses: string[] = []
  const lier = (v: unknown): string => {
    params.push(v)
    return `$${params.length}`
  }

  if (c.types?.length) {
    clauses.push(`e.type IN (${c.types.map(lier).join(', ')})`)
  }
  if (c.project) clauses.push(`e.projet = ${lier(c.project)}`)
  if (c.context) clauses.push(`e.contexte = ${lier(c.context)}`)
  if (c.statuts?.length) {
    clauses.push(`e.statut IN (${c.statuts.map(lier).join(', ')})`)
  }
  for (const tag of c.tags ?? []) {
    // `tags` is stored as JSON; EXISTS over json_each avoids an approximate LIKE.
    clauses.push(
      `EXISTS (SELECT 1 FROM json_each(e.tags) WHERE json_each.value = ${lier(tag)})`,
    )
  }
  if (c.depuis) clauses.push(`${column(c.depuis.field)} >= ${lier(c.depuis.value)}`)
  if (c.jusqu) clauses.push(`${column(c.jusqu.field)} <= ${lier(c.jusqu.value)}`)
  return clauses
}

const ordre = (tris: Sort[] | undefined, defaut: string): string => {
  if (!tris?.length) return defaut
  return tris
    .map((t) => `${column(t.field)} ${t.sens === 'asc' ? 'ASC' : 'DESC'}`)
    .join(', ')
}

/** Search: join FTS5 only when free text was actually asked for. */
export function searchQuery(c: Criterion): Fragment {
  const params: unknown[] = []
  const clauses = filtres(c, params)

  let source = 'entites e'
  // bm25: lower is better. Negated here to honour the port's convention that
  // a higher score means more relevant.
  let score = '1.0'

  // `snippet` returns the excerpt with the matches marked up: that is what
  // lets the interface show *why* a note came up.
  let extracted = "''"

  const fts = c.text?.trim() ? toFts(c.text) : ''
  if (fts) {
    params.push(fts)
    source = `entites_fts f JOIN entites e ON e.id = f.id`
    clauses.push(`entites_fts MATCH $${params.length}`)
    score = '-bm25(entites_fts)'
    // Column 2 = content (0 = id, 1 = title).
    extracted = `snippet(entites_fts, 2, '${MARQUE_DEBUT}', '${MARQUE_FIN}', '…', 14)`
  }

  params.push(Math.min(c.limite ?? 100, 1000))
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  const tri = ordre(c.sort, fts ? 'score DESC' : 'e.modifie DESC')

  return {
    sql: `SELECT e.donnees AS data, ${score} AS score, ${extracted} AS extracted
          FROM ${source} ${where}
          ORDER BY ${tri}
          LIMIT $${params.length}`,
    params,
  }
}

const EXPRESSION: Record<Aggregate, (col: string) => string> = {
  compte: () => 'COUNT(*)',
  somme: (col) => `COALESCE(SUM(CAST(${col} AS REAL)), 0)`,
  moyenne: (col) => `AVG(CAST(${col} AS REAL))`,
  min: (col) => `MIN(CAST(${col} AS REAL))`,
  max: (col) => `MAX(CAST(${col} AS REAL))`,
}

/** Aggregation computed in SQL, so a custom page never loads the whole vault. */
export function aggregateQuery(c: AggregateCriterion): Fragment {
  const params: unknown[] = []
  const clauses = filtres(c, params)
  const agregat = c.agregat ?? 'compte'

  if (agregat !== 'compte' && !c.sur) {
    throw new ErreurAffichable('erreur.agregatSansSur', { agregat })
  }

  let source = 'entites e'
  if (c.text?.trim()) {
    params.push(toFts(c.text))
    source = `entites_fts f JOIN entites e ON e.id = f.id`
    clauses.push(`entites_fts MATCH $${params.length}`)
  }

  const key = column(c.grouperPar)
  const value = EXPRESSION[agregat](c.sur ? column(c.sur) : '1')
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''

  params.push(Math.min(c.limite ?? 100, 1000))
  return {
    sql: `SELECT ${key} AS key, ${value} AS value
          FROM ${source} ${where}
          GROUP BY ${key}
          ORDER BY value DESC
          LIMIT $${params.length}`,
    params,
  }
}
