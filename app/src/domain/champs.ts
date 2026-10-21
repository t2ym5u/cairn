/**
 * Description des champs éditables, par type d'entité.
 *
 * C'est ce qui permet d'éditer le frontmatter avec des contrôles typés plutôt
 * qu'en tapant du YAML : un status devient une liste fermée, une échéance un
 * sélecteur de date, un project une référence vers une entité existante.
 */
import type { EntityType } from './types'

export type Controle =
  | 'texte'
  | 'date'
  | 'select'
  | 'tags'
  /** Référence vers une entité d'un type donné. */
  | 'reference'
  /** Référence multiple. */
  | 'references'
  /** Affiché, non modifiable. */
  | 'lecture'

export interface ChampEditable {
  cle: string
  libelle: string
  controle: Controle
  /** Valeurs admises pour un `select`. */
  options?: readonly string[]
  /** Type visé par une `reference` ou des `references`. */
  cible?: TypeEntite
}

const STATUT_PROJET = ['actif', 'en-pause', 'termine', 'abandonne'] as const
const STATUT_ACTION = ['a-faire', 'en-cours', 'fait', 'annule'] as const
const ORIGINE = ['manuel', 'meeting', 'note'] as const

/** Champs présents sur toutes les entités. `modifie` est posé à l'écriture. */
const COMMUNS: ChampEditable[] = [
  { cle: 'contexte', libelle: 'Contexte', controle: 'texte' },
  // Le title du frontmatter, distinct du nom de fichier : déplacer ou renommer
  // le fichier passe par l'action dédiée, qui réécrit aussi les liens.
  { cle: 'title', libelle: 'Titre', controle: 'texte' },
  { cle: 'tags', libelle: 'Tags', controle: 'tags' },
  { cle: 'created', libelle: 'Créé', controle: 'date' },
  { cle: 'modified', libelle: 'Modifié', controle: 'lecture' },
]

const PROPRES: Record<TypeEntite, ChampEditable[]> = {
  projet: [
    { cle: 'status', libelle: 'Statut', controle: 'select', options: STATUT_PROJET },
    { cle: 'start', libelle: 'Début', controle: 'date' },
    { cle: 'due', libelle: 'Échéance', controle: 'date' },
    { cle: 'repo', libelle: 'Dépôt de code', controle: 'texte' },
  ],
  action: [
    { cle: 'status', libelle: 'Statut', controle: 'select', options: STATUT_ACTION },
    { cle: 'project', libelle: 'Project', controle: 'reference', cible: 'project' },
    { cle: 'start', libelle: 'Début', controle: 'date' },
    { cle: 'due', libelle: 'Échéance', controle: 'date' },
    { cle: 'origin', libelle: 'Origine', controle: 'select', options: ORIGINE },
    { cle: 'meeting', libelle: 'Réunion', controle: 'reference', cible: 'meeting' },
  ],
  reunion: [
    { cle: 'date', libelle: 'Date', controle: 'date' },
    { cle: 'participants', libelle: 'Participants', controle: 'references', cible: 'personne' },
    { cle: 'projects', libelle: 'Projets', controle: 'references', cible: 'project' },
    { cle: 'transcribedAt', libelle: 'Transcrit le', controle: 'lecture' },
    { cle: 'audio', libelle: 'Audio', controle: 'lecture' },
  ],
  decision: [
    { cle: 'date', libelle: 'Date', controle: 'date' },
    { cle: 'project', libelle: 'Project', controle: 'reference', cible: 'project' },
    { cle: 'meeting', libelle: 'Réunion', controle: 'reference', cible: 'meeting' },
    { cle: 'context', libelle: 'Contexte', controle: 'texte' },
    { cle: 'choice', libelle: 'Choix', controle: 'texte' },
    { cle: 'consequences', libelle: 'Conséquences', controle: 'texte' },
  ],
  note: [{ cle: 'project', libelle: 'Project', controle: 'reference', cible: 'project' }],
  personne: [{ cle: 'email', libelle: 'Courriel', controle: 'texte' }],
}

export const champsEditables = (type: TypeEntite): ChampEditable[] => [
  ...PROPRES[type],
  ...COMMUNS,
]

/**
 * Champs qu'aucun contrôle ne sait éditer — `jalons`, structure imbriquée.
 * Ils restent affichés en lecture et se modifient dans l'éditeur Markdown.
 */
export const NON_EDITABLES = new Set(['milestones', 'summary'])

/** Contextes présents dans le coffre, par fréquence décroissante. */
export function inventaireContextes(
  entites: { contexte?: string }[],
): { contexte: string; nombre: number }[] {
  const comptes = new Map<string, number>()
  for (const e of entites) {
    const c = e.contexte?.trim()
    if (c) comptes.set(c, (comptes.get(c) ?? 0) + 1)
  }
  return [...comptes]
    .map(([contexte, nombre]) => ({ contexte, nombre }))
    .sort((a, b) => b.nombre - a.nombre || a.contexte.localeCompare(b.contexte, 'fr'))
}

/** Tous les tags du coffre, avec leur nombre d'emplois, du plus fréquent au moins. */
export function inventaireTags(
  entites: { tags: string[] }[],
): { tag: string; nombre: number }[] {
  const comptes = new Map<string, number>()
  for (const e of entites) {
    // Un même tag répété dans une note ne compte qu'une fois.
    for (const t of new Set(e.tags)) comptes.set(t, (comptes.get(t) ?? 0) + 1)
  }
  return [...comptes]
    .map(([tag, nombre]) => ({ tag, nombre }))
    .sort((a, b) => b.nombre - a.nombre || a.tag.localeCompare(b.tag, 'fr'))
}

/** Normalise un tag saisi : minuscules, espaces en tirets, accents conservés. */
export const normaliserTag = (brut: string): string =>
  brut.trim().toLowerCase().replace(/\s+/g, '-').replace(/^#+/, '')

/**
 * Applique un renommage ou une fusion de tag à une liste.
 * Une cible vide supprime le tag. Les doublons créés par une fusion sont fondus.
 */
export function renommerTag(tags: string[], depuis: string, vers: string): string[] {
  const cible = normaliserTag(vers)
  const sortie = tags.flatMap((t) => (t === depuis ? (cible ? [cible] : []) : [t]))
  return [...new Set(sortie)]
}
