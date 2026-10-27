/**
 * ` ```hub ` query blocks (ADR-0006).
 *
 * The block's body is YAML written by hand by the user. It is validated against
 * a closed list of keys and fields: nothing unknown reaches the SQL layer, and
 * a typo must produce a readable message inside the note rather than a crash.
 */
import { parse as parseYaml } from 'yaml'
import { QUERY_FIELDS, type QueryField, type Criterion, type AggregateCriterion } from '../../../ports'
import { TYPES, type EntityType } from '../../../domain/types'

/**
 * `gantt` renders the same chart as the standalone view, over the block's own
 * query: a note can then hold the schedule of its own subject, rather than
 * sending the reader to a global view and asking them to filter it again.
 */
export const VUES = [
  'table',
  'liste',
  'compteur',
  'barres',
  'gantt',
  'calendrier',
  'kanban',
  'chronologie',
] as const
export type View = (typeof VUES)[number]

export interface BlocHub {
  title?: string
  view: View
  critere: Criterion | AggregateCriterion
  /** Columns shown in `table` view. Defaults to title, status, due date. */
  columns: QueryField[]
  /**
   * Field the `kanban` view splits into columns. Defaults to the status.
   *
   * A key of its own rather than `grouperPar`: that one turns the query into
   * an aggregate, which returns counts. A board needs the entities.
   */
  colonnesPar?: QueryField
}

/** Column order per field, so a board does not sort « fait » before « à faire ». */
export const ORDRE_COLONNES: Record<string, readonly string[]> = {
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

const CLES_CRITERE = new Set([
  'texte',
  'types',
  'projet',
  'statuts',
  'tags',
  'depuis',
  'jusqu',
  'trier',
  'limite',
])
const CLES_AGREGE = new Set(['grouperPar', 'agregat', 'sur'])
const CLES_BLOC = new Set(['titre', 'vue', 'colonnes', 'colonnesPar'])
const AGREGATS = new Set(['compte', 'somme', 'moyenne', 'min', 'max'])

export class ErreurBloc extends Error {}

const estChamp = (v: unknown): v is QueryField =>
  (QUERY_FIELDS as readonly string[]).includes(String(v))

const field = (v: unknown, ou: string): QueryField => {
  if (!estChamp(v)) {
    throw new ErreurBloc(
      `${ou} : champ inconnu « ${String(v)} ». Attendus : ${QUERY_FIELDS.join(', ')}.`,
    )
  }
  return v
}

const listeDeTextes = (v: unknown, key: string): string[] => {
  if (typeof v === 'string') return [v]
  if (Array.isArray(v)) return v.map(String)
  throw new ErreurBloc(`« ${key} » attend une liste ou une chaîne.`)
}

const borne = (v: unknown, key: string): { field: QueryField; value: string } => {
  if (typeof v !== 'object' || v === null) {
    throw new ErreurBloc(`« ${key} » attend { champ, valeur }.`)
  }
  const o = v as Record<string, unknown>
  // `champ` and `valeur` are what one types in the note.
  return { field: field(o.champ, key), value: String(o.valeur ?? '') }
}

/**
 * Validates an already decoded criteria object. Shared by ` ```hub ` blocks and
 * by the queries declared at the head of a code cell (ADR-0006).
 */
export function construireCritere(o: Record<string, unknown>): Criterion | AggregateCriterion {
  for (const key of Object.keys(o)) {
    if (!CLES_CRITERE.has(key) && !CLES_AGREGE.has(key)) {
      throw new ErreurBloc(`Clé inconnue « ${key} ».`)
    }
  }
  return batirCritere(o)
}

/** Parses a block's YAML body. Throws `ErreurBloc` with a displayable message. */
export function analyserBloc(yaml: string): BlocHub {
  let raw: unknown
  try {
    raw = parseYaml(yaml) ?? {}
  } catch (e) {
    throw new ErreurBloc(`YAML invalide : ${e instanceof Error ? e.message : String(e)}`)
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new ErreurBloc('Le bloc attend un objet YAML (clé: valeur).')
  }
  const o = raw as Record<string, unknown>

  for (const key of Object.keys(o)) {
    if (!CLES_BLOC.has(key) && !CLES_CRITERE.has(key) && !CLES_AGREGE.has(key)) {
      throw new ErreurBloc(`Clé inconnue « ${key} ».`)
    }
  }

  const view = (o.vue ?? 'table') as View
  if (!VUES.includes(view)) {
    throw new ErreurBloc(
      `Vue inconnue « ${String(o.vue)} ». Attendues : ${VUES.join(', ')}.`,
    )
  }

  const critere = batirCritere(o) as Record<string, unknown>

  if (view === 'barres' && critere.grouperPar === undefined) {
    throw new ErreurBloc('La vue « barres » exige « grouperPar ».')
  }

  const columns = o.colonnes
    ? listeDeTextes(o.colonnes, 'colonnes').map((c) => field(c, 'colonnes'))
    : (['titre', 'statut', 'echeance'] as QueryField[])

  return {
    // `titre:` is what the user types in the note.
    title: o.titre === undefined ? undefined : String(o.titre),
    view,
    columns,
    colonnesPar:
      view === 'kanban' ? field(o.colonnesPar ?? 'statut', 'colonnesPar') : undefined,
    critere: critere as Criterion | AggregateCriterion,
  }
}

function batirCritere(o: Record<string, unknown>): Criterion | AggregateCriterion {
  const critere: Record<string, unknown> = {}
  if (o.texte !== undefined) critere.text = String(o.texte)
  if (o.projet !== undefined) critere.project = String(o.projet)
  if (o.statuts !== undefined) critere.statuts = listeDeTextes(o.statuts, 'statuts')
  if (o.tags !== undefined) critere.tags = listeDeTextes(o.tags, 'tags')
  if (o.depuis !== undefined) critere.depuis = borne(o.depuis, 'depuis')
  if (o.jusqu !== undefined) critere.jusqu = borne(o.jusqu, 'jusqu')
  if (o.limite !== undefined) {
    const n = Number(o.limite)
    if (!Number.isInteger(n) || n < 1)
      throw new ErreurBloc('« limite » attend un integer positif.')
    critere.limite = n
  }

  if (o.types !== undefined) {
    const types = listeDeTextes(o.types, 'types')
    for (const t of types) {
      if (!(TYPES as readonly string[]).includes(t)) {
        throw new ErreurBloc(`Type inconnu « ${t} ». Attendus : ${TYPES.join(', ')}.`)
      }
    }
    critere.types = types as EntityType[]
  }

  if (o.trier !== undefined) {
    const brutTris = Array.isArray(o.trier) ? o.trier : [o.trier]
    critere.sort = brutTris.map((t) => {
      const x = (typeof t === 'object' && t !== null ? t : {}) as Record<string, unknown>
      const sens = String(x.sens ?? 'asc')
      if (sens !== 'asc' && sens !== 'desc') {
        throw new ErreurBloc(`« sens » attend asc ou desc, reçu « ${sens} ».`)
      }
      return { field: field(x.champ, 'trier'), sens }
    })
  }

  if (o.grouperPar !== undefined) {
    const agregat = String(o.agregat ?? 'compte')
    if (!AGREGATS.has(agregat)) {
      throw new ErreurBloc(
        `Agrégat inconnu « ${agregat} ». Attendus : ${[...AGREGATS].join(', ')}.`,
      )
    }
    if (agregat !== 'compte' && o.sur === undefined) {
      throw new ErreurBloc(`L'agrégat « ${agregat} » exige un champ « sur ».`)
    }
    critere.grouperPar = field(o.grouperPar, 'grouperPar')
    critere.agregat = agregat
    if (o.sur !== undefined) critere.sur = field(o.sur, 'sur')
  }

  return critere as Criterion | AggregateCriterion
}

export const estAgrege = (c: Criterion | AggregateCriterion): c is AggregateCriterion =>
  'grouperPar' in c && c.grouperPar !== undefined
