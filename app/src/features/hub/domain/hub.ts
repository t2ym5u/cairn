/**
 * ` ```hub ` query blocks (ADR-0006).
 *
 * The block's body is YAML written by hand by the user. It is validated against
 * a closed list of keys and fields: nothing unknown reaches the SQL layer, and
 * a typo must produce a readable message inside the note rather than a crash.
 */
import { parse as parseYaml } from 'yaml'
import {
  QUERY_FIELDS,
  type QueryField,
  type Criterion,
  type AggregateCriterion,
} from '../../../ports'
import { TYPES, type EntityType } from '../../../domain/types'

/**
 * `gantt` renders the same chart as the standalone view, over the block's own
 * query: a note can then hold the schedule of its own subject, rather than
 * sending the reader to a global view and asking them to filter it again.
 */
export const VIEWS = [
  'table',
  'liste',
  'compteur',
  'barres',
  'gantt',
  'calendrier',
  'kanban',
  'chronologie',
] as const
export type View = (typeof VIEWS)[number]

export interface HubBlock {
  title?: string
  view: View
  criterion: Criterion | AggregateCriterion
  /** Columns shown in `table` view. Defaults to title, status, due date. */
  columns: QueryField[]
  /**
   * Field the `kanban` view splits into columns. Defaults to the status.
   *
   * A key of its own rather than `grouperPar`: that one turns the query into
   * an agregat, which returns counts. A board needs the entities.
   */
  colonnesPar?: QueryField
}

/** Column order per field, so a board does not sort « fait » before « à faire ». */
export const COLUMN_ORDER: Record<string, readonly string[]> = {
  statut: [
    'a-faire',
    'en-attente',
    'en-cours',
    'fait',
    'annule',
    'actif',
    'en-pause',
    'termine',
    'abandonne',
  ],
  origine: ['manuel', 'reunion', 'note'],
}

const CRITERION_KEYS = new Set([
  'texte',
  'contexte',
  'types',
  'projet',
  'statuts',
  'tags',
  'depuis',
  'jusqu',
  'trier',
  'limite',
])
const AGGREGATE_KEYS = new Set(['grouperPar', 'agregat', 'sur'])
const BLOCK_KEYS = new Set(['titre', 'vue', 'colonnes', 'colonnesPar'])
const AGGREGATES = new Set(['compte', 'somme', 'moyenne', 'min', 'max'])

export class BlockError extends Error {}

const isQueryField = (v: unknown): v is QueryField =>
  (QUERY_FIELDS as readonly string[]).includes(String(v))

const field = (v: unknown, ou: string): QueryField => {
  if (!isQueryField(v)) {
    throw new BlockError(
      `${ou} : champ inconnu « ${String(v)} ». Attendus : ${QUERY_FIELDS.join(', ')}.`,
    )
  }
  return v
}

const textList = (v: unknown, key: string): string[] => {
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
  return { field: field(o.champ, key), value: String(o.valeur ?? '') }
}

/**
 * Validates an already decoded criteria object. Shared by ` ```hub ` blocks and
 * by the queries declared at the head of a code cell (ADR-0006).
 */
export function parseCriterion(
  o: Record<string, unknown>,
): Criterion | AggregateCriterion {
  for (const key of Object.keys(o)) {
    if (!CRITERION_KEYS.has(key) && !AGGREGATE_KEYS.has(key)) {
      throw new BlockError(`Clé inconnue « ${key} ».`)
    }
  }
  return buildCriterion(o)
}

/** Parses a block's YAML body. Throws `BlockError` with a displayable message. */
export function parseBlock(yaml: string): HubBlock {
  let raw: unknown
  try {
    raw = parseYaml(yaml) ?? {}
  } catch (e) {
    throw new BlockError(`YAML invalide : ${e instanceof Error ? e.message : String(e)}`)
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new BlockError('Le bloc attend un objet YAML (clé: valeur).')
  }
  const o = raw as Record<string, unknown>

  for (const key of Object.keys(o)) {
    if (!BLOCK_KEYS.has(key) && !CRITERION_KEYS.has(key) && !AGGREGATE_KEYS.has(key)) {
      throw new BlockError(`Clé inconnue « ${key} ».`)
    }
  }

  const view = (o.vue ?? 'table') as View
  if (!VIEWS.includes(view)) {
    throw new BlockError(
      `Vue inconnue « ${String(o.vue)} ». Attendues : ${VIEWS.join(', ')}.`,
    )
  }

  const criterion = buildCriterion(o) as Record<string, unknown>

  if (view === 'barres' && criterion.grouperPar === undefined) {
    throw new BlockError('La vue « barres » exige « grouperPar ».')
  }

  const columns = o.colonnes
    ? textList(o.colonnes, 'colonnes').map((c) => field(c, 'colonnes'))
    : (['titre', 'statut', 'echeance'] as QueryField[])

  return {
    // `titre:` is what the user types in the note.
    title: o.titre === undefined ? undefined : String(o.titre),
    view,
    columns,
    colonnesPar:
      view === 'kanban' ? field(o.colonnesPar ?? 'statut', 'colonnesPar') : undefined,
    criterion: criterion as Criterion | AggregateCriterion,
  }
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
      return { field: field(x.champ, 'trier'), sens }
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
    criterion.grouperPar = field(o.grouperPar, 'grouperPar')
    criterion.agregat = agregat
    if (o.sur !== undefined) criterion.sur = field(o.sur, 'sur')
  }

  return criterion as Criterion | AggregateCriterion
}

export const isAggregate = (c: Criterion | AggregateCriterion): c is AggregateCriterion =>
  'grouperPar' in c && c.grouperPar !== undefined
