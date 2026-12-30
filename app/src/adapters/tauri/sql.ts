/**
 * Builds the SQL from a `Criterion`.
 *
 * `Criterion` is written by hand in the user's notes (ADR-0006): **no value from
 * the criteria may ever be concatenated into the SQL**. Field names go through
 * a closed lookup table, values through bound parameters.
 */
import { START_MARK, END_MARK } from '../../domain/search'
import type {
  Aggregate,
  QueryField,
  Criterion,
  AggregateCriterion,
  Sort,
} from '../../ports'
import { DisplayableError } from '../../domain/errors'
import { CARRIERS } from '../../domain/bulk'
import { TEMPLATES_FOLDER } from '../../domain/templates'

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
  if (!col) throw new DisplayableError('error.unknownField', { champ: String(c) })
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
  const query = positives.join(' AND ')
  return negatives.length ? `${query} NOT (${negatives.join(' OR ')})` : query
}

export interface Fragment {
  sql: string
  params: unknown[]
}

/** Builds the WHERE clause shared by searches and aggregations. */
function filterList(c: Criterion, params: unknown[]): string[] {
  const clauses: string[] = []
  const bind = (v: unknown): string => {
    params.push(v)
    return `$${params.length}`
  }

  if (c.types?.length) {
    clauses.push(`e.type IN (${c.types.map(bind).join(', ')})`)
  }
  if (c.project) clauses.push(`e.projet = ${bind(c.project)}`)
  if (c.context) clauses.push(`e.contexte = ${bind(c.context)}`)
  if (c.statuts?.length) {
    clauses.push(`e.statut IN (${c.statuts.map(bind).join(', ')})`)
  }
  for (const tag of c.tags ?? []) {
    // `tags` is stored as JSON; EXISTS over json_each avoids an approximate LIKE.
    clauses.push(
      `EXISTS (SELECT 1 FROM json_each(e.tags) WHERE json_each.value = ${bind(tag)})`,
    )
  }
  /*
   * Empty, on the kinds that carry the field — `lacks()` in SQL. A meeting
   * keeps its subjects in a list the `projet` column never sees, so it is
   * read from the stored JSON: without that, every attached meeting would
   * have counted as unattached.
   */
  if (c.sans?.length) {
    // Not `LIKE '_modeles/%'`: `_` is a LIKE wildcard.
    const prefix = `${TEMPLATES_FOLDER}/`
    clauses.push(`substr(e.id, 1, ${prefix.length}) <> ${bind(prefix)}`)
  }
  for (const f of c.sans ?? []) {
    if (f === 'projet') {
      const kinds = CARRIERS.project.map(bind).join(', ')
      clauses.push(
        `e.type IN (${kinds}) AND COALESCE(e.projet, '') = '' AND COALESCE(json_array_length(e.donnees, '$.projects'), 0) = 0`,
      )
    } else if (f === 'echeance') {
      const kinds = CARRIERS.due.map(bind).join(', ')
      clauses.push(`e.type IN (${kinds}) AND COALESCE(e.echeance, '') = ''`)
    } else {
      throw new DisplayableError('error.unknownField', { champ: String(f) })
    }
  }
  if (c.depuis) clauses.push(`${column(c.depuis.field)} >= ${bind(c.depuis.value)}`)
  if (c.jusqu) clauses.push(`${column(c.jusqu.field)} <= ${bind(c.jusqu.value)}`)
  return clauses
}

const order = (tris: Sort[] | undefined, defaut: string): string => {
  if (!tris?.length) return defaut
  return tris
    .map((t) => `${column(t.field)} ${t.sens === 'asc' ? 'ASC' : 'DESC'}`)
    .join(', ')
}

/** Search: join FTS5 only when free text was actually asked for. */
export function searchQuery(c: Criterion): Fragment {
  const params: unknown[] = []
  const clauses = filterList(c, params)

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
    extracted = `snippet(entites_fts, 2, '${START_MARK}', '${END_MARK}', '…', 14)`
  }

  params.push(Math.min(c.limite ?? 100, 1000))
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  const tri = order(c.sort, fts ? 'score DESC' : 'e.modifie DESC')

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
  const clauses = filterList(c, params)
  const agregat = c.agregat ?? 'compte'

  if (agregat !== 'compte' && !c.sur) {
    throw new DisplayableError('error.aggregateWithoutSur', { agregat })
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
