/**
 * ` ```hub ` query blocks (ADR-0006).
 *
 * The block's body is YAML written by hand by the user. It is validated against
 * a closed list of keys and fields: nothing unknown reaches the SQL layer, and
 * a typo must produce a readable message inside the note rather than a crash.
 */
import { parse as parseYaml } from 'yaml'
import {
  type AggregateCriterion,
  BlockError,
  type Criterion,
  parseCriterion,
  type QueryField,
  queryField,
  textList,
} from '../../api'

const BLOCK_KEYS = new Set(['titre', 'vue', 'colonnes', 'colonnesPar'])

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

  // First, so an unknown key is what one hears about before anything else.
  const criterion = parseCriterion(o, BLOCK_KEYS) as Record<string, unknown>

  const view = (o.vue ?? 'table') as View
  if (!VIEWS.includes(view)) {
    throw new BlockError(
      `Vue inconnue « ${String(o.vue)} ». Attendues : ${VIEWS.join(', ')}.`,
    )
  }

  if (view === 'barres' && criterion.grouperPar === undefined) {
    throw new BlockError('La vue « barres » exige « grouperPar ».')
  }

  const columns = o.colonnes
    ? textList(o.colonnes, 'colonnes').map((c) => queryField(c, 'colonnes'))
    : (['titre', 'statut', 'echeance'] as QueryField[])

  return {
    // `titre:` is what the user types in the note.
    title: o.titre === undefined ? undefined : String(o.titre),
    view,
    columns,
    colonnesPar:
      view === 'kanban'
        ? queryField(o.colonnesPar ?? 'statut', 'colonnesPar')
        : undefined,
    criterion: criterion as Criterion | AggregateCriterion,
  }
}
