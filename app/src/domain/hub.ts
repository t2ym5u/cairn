/**
 * Blocs de requête ` ```hub ` (ADR-0006).
 *
 * Le contenu du bloc est du YAML écrit à la main par l'utilisateur. Il est
 * validé contre une liste fermée de clés et de champs : rien d'inconnu ne
 * descend vers la couche SQL, et une erreur de saisie doit produire un message
 * lisible dans la note plutôt qu'un plantage.
 */
import { parse as parseYaml } from 'yaml'
import { CHAMPS, type Champ, type Critere, type CritereAgrege } from '../ports'
import { TYPES, type EntityType } from './types'

export const VUES = ['table', 'liste', 'compteur', 'barres'] as const
export type View = (typeof VUES)[number]

export interface BlocHub {
  title?: string
  view: View
  critere: Critere | CritereAgrege
  /** Colonnes affichées en vue `table`. Par défaut : titre, statut, échéance. */
  columns: Champ[]
}

const CLES_CRITERE = new Set([
  'texte', 'types', 'projet', 'statuts', 'tags', 'depuis', 'jusqu', 'trier', 'limite',
])
const CLES_AGREGE = new Set(['grouperPar', 'agregat', 'sur'])
const CLES_BLOC = new Set(['titre', 'vue', 'colonnes'])
const AGREGATS = new Set(['compte', 'somme', 'moyenne', 'min', 'max'])

export class ErreurBloc extends Error {}

const estChamp = (v: unknown): v is Champ => (CHAMPS as readonly string[]).includes(String(v))

const field = (v: unknown, ou: string): Champ => {
  if (!estChamp(v)) {
    throw new ErreurBloc(`${ou} : champ inconnu « ${String(v)} ». Attendus : ${CHAMPS.join(', ')}.`)
  }
  return v
}

const listeDeTextes = (v: unknown, key: string): string[] => {
  if (typeof v === 'string') return [v]
  if (Array.isArray(v)) return v.map(String)
  throw new ErreurBloc(`« ${key} » attend une liste ou une chaîne.`)
}

const borne = (v: unknown, key: string): { field: Champ; value: string } => {
  if (typeof v !== 'object' || v === null) {
    throw new ErreurBloc(`« ${key} » attend { champ, valeur }.`)
  }
  const o = v as Record<string, unknown>
  // `champ` et `valeur` sont ce que l'on tape dans la note.
  return { field: field(o.champ, key), value: String(o.valeur ?? '') }
}

/**
 * Valide un objet de critère déjà décodé. Partagé par les blocs ` ```hub ` et
 * par les requêtes déclarées en tête d'une cellule de code (ADR-0006).
 */
export function construireCritere(o: Record<string, unknown>): Critere | CritereAgrege {
  for (const key of Object.keys(o)) {
    if (!CLES_CRITERE.has(key) && !CLES_AGREGE.has(key)) {
      throw new ErreurBloc(`Clé inconnue « ${key} ».`)
    }
  }
  return batirCritere(o)
}

/** Analyse le corps YAML d'un bloc. Lève `ErreurBloc` avec un message affichable. */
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
    throw new ErreurBloc(`Vue inconnue « ${String(o.vue)} ». Attendues : ${VUES.join(', ')}.`)
  }

  const critere = batirCritere(o) as Record<string, unknown>

  if (view === 'barres' && critere.grouperPar === undefined) {
    throw new ErreurBloc('La vue « barres » exige « grouperPar ».')
  }

  const columns = o.colonnes
    ? listeDeTextes(o.colonnes, 'colonnes').map((c) => field(c, 'colonnes'))
    : (['titre', 'statut', 'echeance'] as Champ[])

  return {
    // `titre:` est ce que l'utilisateur tape dans sa note.
    title: o.titre === undefined ? undefined : String(o.titre),
    view,
    columns,
    critere: critere as Critere | CritereAgrege,
  }
}

function batirCritere(o: Record<string, unknown>): Critere | CritereAgrege {
  const critere: Record<string, unknown> = {}
  if (o.texte !== undefined) critere.text = String(o.texte)
  if (o.projet !== undefined) critere.project = String(o.projet)
  if (o.statuts !== undefined) critere.statuts = listeDeTextes(o.statuts, 'statuts')
  if (o.tags !== undefined) critere.tags = listeDeTextes(o.tags, 'tags')
  if (o.depuis !== undefined) critere.depuis = borne(o.depuis, 'depuis')
  if (o.jusqu !== undefined) critere.jusqu = borne(o.jusqu, 'jusqu')
  if (o.limite !== undefined) {
    const n = Number(o.limite)
    if (!Number.isInteger(n) || n < 1) throw new ErreurBloc('« limite » attend un entier positif.')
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
      throw new ErreurBloc(`Agrégat inconnu « ${agregat} ». Attendus : ${[...AGREGATS].join(', ')}.`)
    }
    if (agregat !== 'compte' && o.sur === undefined) {
      throw new ErreurBloc(`L'agrégat « ${agregat} » exige un champ « sur ».`)
    }
    critere.grouperPar = field(o.grouperPar, 'grouperPar')
    critere.agregat = agregat
    if (o.sur !== undefined) critere.sur = field(o.sur, 'sur')
  }

  return critere as Critere | CritereAgrege
}

export const estAgrege = (c: Critere | CritereAgrege): c is CritereAgrege =>
  'grouperPar' in c && c.grouperPar !== undefined
