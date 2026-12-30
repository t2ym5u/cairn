/**
 * The declarative criterion, read from what a user typed (ADR-0006).
 *
 * Core rather than part of the ` ```hub ` blocks: a block is one place a
 * criterion is written, the head of a code cell is another, and the
 * `Criterion` it produces is the index's own type. Kept in the `hub` feature,
 * it made the cells and the export reach into a sibling feature for it.
 *
 * Keys stay French: they are written inside notes, so they are vault data
 * (ADR-0012). Nothing unknown reaches the SQL layer, and a typo must produce a
 * readable message inside the note rather than a crash.
 */
import {
  EMPTY_FIELDS,
  QUERY_FIELDS,
  type EmptyField,
  type QueryField,
  type Criterion,
  type AggregateCriterion,
} from '../ports'
import { TYPES, type EntityType } from './types'

const CRITERION_KEYS = new Set([
  'texte',
  'contexte',
  'types',
  'projet',
  'statuts',
  'tags',
  'sans',
  'depuis',
  'jusqu',
  'trier',
  'limite',
])
const AGGREGATE_KEYS = new Set(['grouperPar', 'agregat', 'sur'])
const AGGREGATES = new Set(['compte', 'somme', 'moyenne', 'min', 'max'])

export class BlockError extends Error {}

const isQueryField = (v: unknown): v is QueryField =>
  (QUERY_FIELDS as readonly string[]).includes(String(v))

export const queryField = (v: unknown, ou: string): QueryField => {
  if (!isQueryField(v)) {
    throw new BlockError(
      `${ou} : champ inconnu « ${String(v)} ». Attendus : ${QUERY_FIELDS.join(', ')}.`,
    )
  }
  return v
}

export const textList = (v: unknown, key: string): string[] => {
  if (typeof v === 'string') return [v]
  if (Array.isArray(v)) return v.map(String)
  throw new BlockError(`« ${key} » attend une liste ou une chaîne.`)
}

const bound = (v: unknown, key: string): { field: QueryField; value: string } => {
  if (typeof v !== 'object' || v === null) {
    throw new BlockError(`« ${key} » attend { champ, valeur }.`)
  }
  const o = v as Record<string, unknown>
  // `champ` and `value` are what one types in the note.
  return { field: queryField(o.champ, key), value: String(o.valeur ?? '') }
}

/**
 * Validates an already decoded criteria object. Shared by ` ```hub ` blocks and
 * by the queries declared at the head of a code cell (ADR-0006).
 */
export function parseCriterion(
  o: Record<string, unknown>,
  /** Keys the caller reads itself and the criterion ignores — a block's `vue`. */
  extra: ReadonlySet<string> = new Set(),
): Criterion | AggregateCriterion {
  for (const key of Object.keys(o)) {
    if (!CRITERION_KEYS.has(key) && !AGGREGATE_KEYS.has(key) && !extra.has(key)) {
      throw new BlockError(`Clé inconnue « ${key} ».`)
    }
  }
  return buildCriterion(o)
}

function buildCriterion(o: Record<string, unknown>): Criterion | AggregateCriterion {
  const criterion: Record<string, unknown> = {}
  // `texte`, not `textOf`: the key is written inside notes, so it is vault
  // data and stays French (ADR-0012). The English pass renamed it here and
  // nowhere else, so `CRITERION_KEYS` kept accepting `texte` while this line
  // looked for a key no block has ever contained — the filter was accepted
  // and quietly did nothing.
  if (o.texte !== undefined) criterion.text = String(o.texte)
  if (o.contexte !== undefined) criterion.context = String(o.contexte)
  if (o.projet !== undefined) criterion.project = String(o.projet)
  if (o.statuts !== undefined) criterion.statuts = textList(o.statuts, 'statuts')
  if (o.tags !== undefined) criterion.tags = textList(o.tags, 'tags')
  if (o.sans !== undefined) {
    const sans = textList(o.sans, 'sans')
    for (const f of sans) {
      if (!(EMPTY_FIELDS as readonly string[]).includes(f)) {
        throw new BlockError(
          `« sans » ne connaît pas « ${f} ». Attendus : ${EMPTY_FIELDS.join(', ')}.`,
        )
      }
    }
    criterion.sans = sans as EmptyField[]
  }
  if (o.depuis !== undefined) criterion.depuis = bound(o.depuis, 'depuis')
  if (o.jusqu !== undefined) criterion.jusqu = bound(o.jusqu, 'jusqu')
  if (o.limite !== undefined) {
    const n = Number(o.limite)
    if (!Number.isInteger(n) || n < 1)
      throw new BlockError('« limite » attend un integer positif.')
    criterion.limite = n
  }

  if (o.types !== undefined) {
    const types = textList(o.types, 'types')
    for (const t of types) {
      if (!(TYPES as readonly string[]).includes(t)) {
        throw new BlockError(`Type inconnu « ${t} ». Attendus : ${TYPES.join(', ')}.`)
      }
    }
    criterion.types = types as EntityType[]
  }

  if (o.trier !== undefined) {
    const rawSorts = Array.isArray(o.trier) ? o.trier : [o.trier]
    criterion.sort = rawSorts.map((t) => {
      const x = (typeof t === 'object' && t !== null ? t : {}) as Record<string, unknown>
      const sens = String(x.sens ?? 'asc')
      if (sens !== 'asc' && sens !== 'desc') {
        throw new BlockError(`« sens » attend asc ou desc, reçu « ${sens} ».`)
      }
      return { field: queryField(x.champ, 'trier'), sens }
    })
  }

  if (o.grouperPar !== undefined) {
    const agregat = String(o.agregat ?? 'compte')
    if (!AGGREGATES.has(agregat)) {
      throw new BlockError(
        `Agrégat inconnu « ${agregat} ». Attendus : ${[...AGGREGATES].join(', ')}.`,
      )
    }
    if (agregat !== 'compte' && o.sur === undefined) {
      throw new BlockError(`L'agrégat « ${agregat} » exige un champ « sur ».`)
    }
    criterion.grouperPar = queryField(o.grouperPar, 'grouperPar')
    criterion.agregat = agregat
    if (o.sur !== undefined) criterion.sur = queryField(o.sur, 'sur')
  }

  return criterion as Criterion | AggregateCriterion
}

export const isAggregate = (c: Criterion | AggregateCriterion): c is AggregateCriterion =>
  'grouperPar' in c && c.grouperPar !== undefined
