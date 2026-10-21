/**
 * Describes the editable fields, per entity type.
 *
 * This is what allows editing the frontmatter through typed controls instead
 * of hand-written YAML: a status becomes a closed list, a due date a date
 * picker, a project a reference to an entity that actually exists.
 */
import type { EntityType } from './types'

export type Controle =
  | 'texte'
  | 'date'
  | 'select'
  | 'tags'
  /** Reference to an entity of a given type. */
  | 'reference'
  /** Multiple references. */
  | 'references'
  /** Displayed, not editable. */
  | 'lecture'

export interface ChampEditable {
  cle: string
  libelle: string
  controle: Controle
  /** Allowed values for a `select`. */
  options?: readonly string[]
  /** Entity type targeted by a `reference` or `references`. */
  cible?: EntityType
}

const STATUT_PROJET = ['actif', 'en-pause', 'termine', 'abandonne'] as const
const STATUT_ACTION = ['a-faire', 'en-cours', 'fait', 'annule'] as const
const ORIGINE = ['manuel', 'reunion', 'note'] as const

/** Fields every entity carries. `modified` is stamped on write. */
const COMMUNS: ChampEditable[] = [
  { cle: 'area', libelle: 'Domaine', controle: 'texte' },
  // The frontmatter title, distinct from the file name: moving or renaming the
  // file goes through the dedicated action, which also rewrites the links.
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
 * Fields no control knows how to edit — `milestones`, a nested structure.
 * They stay visible read-only and are changed in the Markdown editor.
 */
export const NON_EDITABLES = new Set(['jalons', 'compteRendu'])

/** Areas of work present in the vault, most frequent first. */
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

/** Every tag in the vault with its usage count, most frequent first. */
export function inventaireTags(
  entites: { tags: string[] }[],
): { tag: string; nombre: number }[] {
  const comptes = new Map<string, number>()
  for (const e of entites) {
    // A tag repeated within one note counts once.
    for (const t of new Set(e.tags)) comptes.set(t, (comptes.get(t) ?? 0) + 1)
  }
  return [...comptes]
    .map(([tag, nombre]) => ({ tag, nombre }))
    .sort((a, b) => b.nombre - a.nombre || a.tag.localeCompare(b.tag, 'fr'))
}

/** Normalises a typed tag: lower case, spaces to hyphens, accents kept. */
export const normaliserTag = (brut: string): string =>
  brut.trim().toLowerCase().replace(/\s+/g, '-').replace(/^#+/, '')

/**
 * Applies a tag rename or merge to a list.
 * An empty target removes the tag. Duplicates created by a merge are folded.
 */
export function renommerTag(tags: string[], depuis: string, vers: string): string[] {
  const cible = normaliserTag(vers)
  const sortie = tags.flatMap((t) => (t === depuis ? (cible ? [cible] : []) : [t]))
  return [...new Set(sortie)]
}
