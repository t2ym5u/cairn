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
  cible?: EntityType
}

const STATUT_PROJET = ['actif', 'en-pause', 'termine', 'abandonne'] as const
const STATUT_ACTION = ['a-faire', 'en-cours', 'fait', 'annule'] as const
const ORIGINE = ['manuel', 'reunion', 'note'] as const

/** Champs présents sur toutes les entités. `modifie` est posé à l'écriture. */
const COMMUNS: ChampEditable[] = [
  { cle: 'area', libelle: 'Domaine', controle: 'texte' },
  // Le title du frontmatter, distinct du nom de fichier : déplacer ou renommer
  // le fichier passe par l'action dédiée, qui réécrit aussi les liens.
  { cle: 'titre', libelle: 'Titre', controle: 'texte' },
  { cle: 'tags', libelle: 'Tags', controle: 'tags' },
  { cle: 'cree', libelle: 'Créé', controle: 'date' },
  { cle: 'modifie', libelle: 'Modifié', controle: 'lecture' },
]

const PROPRES: Record<EntityType, ChampEditable[]> = {
  'projet': [
    { cle: 'statut', libelle: 'Statut', controle: 'select', options: STATUT_PROJET },
    { cle: 'debut', libelle: 'Début', controle: 'date' },
    { cle: 'echeance', libelle: 'Échéance', controle: 'date' },
    { cle: 'depot', libelle: 'Dépôt de code', controle: 'texte' },
  ],
  action: [
    { cle: 'statut', libelle: 'Statut', controle: 'select', options: STATUT_ACTION },
    { cle: 'projet', libelle: 'Project', controle: 'reference', cible: 'projet' },
    { cle: 'debut', libelle: 'Début', controle: 'date' },
    { cle: 'echeance', libelle: 'Échéance', controle: 'date' },
    { cle: 'origine', libelle: 'Origine', controle: 'select', options: ORIGINE },
    { cle: 'reunion', libelle: 'Réunion', controle: 'reference', cible: 'reunion' },
  ],
  'reunion': [
    { cle: 'date', libelle: 'Date', controle: 'date' },
    { cle: 'participants', libelle: 'Participants', controle: 'references', cible: 'personne' },
    { cle: 'projets', libelle: 'Projets', controle: 'references', cible: 'projet' },
    { cle: 'transcrit', libelle: 'Transcrit le', controle: 'lecture' },
    { cle: 'audio', libelle: 'Audio', controle: 'lecture' },
  ],
  decision: [
    { cle: 'date', libelle: 'Date', controle: 'date' },
    { cle: 'projet', libelle: 'Project', controle: 'reference', cible: 'projet' },
    { cle: 'reunion', libelle: 'Réunion', controle: 'reference', cible: 'reunion' },
    { cle: 'area', libelle: 'Domaine', controle: 'texte' },
    { cle: 'choix', libelle: 'Choix', controle: 'texte' },
    { cle: 'consequences', libelle: 'Conséquences', controle: 'texte' },
  ],
  note: [{ cle: 'projet', libelle: 'Project', controle: 'reference', cible: 'projet' }],
  personne: [{ cle: 'email', libelle: 'Courriel', controle: 'texte' }],
}

export const champsEditables = (type: EntityType): ChampEditable[] => [
  ...PROPRES[type],
  ...COMMUNS,
]

/**
 * Champs qu'aucun contrôle ne sait éditer — `jalons`, structure imbriquée.
 * Ils restent affichés en lecture et se modifient dans l'éditeur Markdown.
 */
export const NON_EDITABLES = new Set(['jalons', 'compteRendu'])

/** Domaines de travail présents dans le coffre, par fréquence décroissante. */
export function inventaireDomaines(
  entites: { area?: string }[],
): { area: string; nombre: number }[] {
  const comptes = new Map<string, number>()
  for (const e of entites) {
    const c = e.area?.trim()
    if (c) comptes.set(c, (comptes.get(c) ?? 0) + 1)
  }
  return [...comptes]
    .map(([area, nombre]) => ({ area, nombre }))
    .sort((a, b) => b.nombre - a.nombre || a.area.localeCompare(b.area, 'fr'))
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
