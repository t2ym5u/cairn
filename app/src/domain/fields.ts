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
  key: string
  label: string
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
  { key: 'area', label: 'Domaine', controle: 'texte' },
  // The frontmatter title, distinct from the file name: moving or renaming the
  // file goes through the dedicated action, which also rewrites the links.
  { key: 'titre', label: 'Titre', controle: 'texte' },
  { key: 'tags', label: 'Tags', controle: 'tags' },
  { key: 'cree', label: 'Créé', controle: 'date' },
  { key: 'modifie', label: 'Modifié', controle: 'lecture' },
]

const PROPRES: Record<EntityType, ChampEditable[]> = {
  'projet': [
    { key: 'statut', label: 'Statut', controle: 'select', options: STATUT_PROJET },
    { key: 'debut', label: 'Début', controle: 'date' },
    { key: 'echeance', label: 'Échéance', controle: 'date' },
    { key: 'depot', label: 'Dépôt de code', controle: 'texte' },
  ],
  action: [
    { key: 'statut', label: 'Statut', controle: 'select', options: STATUT_ACTION },
    { key: 'projet', label: 'Project', controle: 'reference', cible: 'projet' },
    { key: 'debut', label: 'Début', controle: 'date' },
    { key: 'echeance', label: 'Échéance', controle: 'date' },
    { key: 'origine', label: 'Origine', controle: 'select', options: ORIGINE },
    { key: 'reunion', label: 'Réunion', controle: 'reference', cible: 'reunion' },
  ],
  'reunion': [
    { key: 'date', label: 'Date', controle: 'date' },
    { key: 'participants', label: 'Participants', controle: 'references', cible: 'personne' },
    { key: 'projets', label: 'Projets', controle: 'references', cible: 'projet' },
    { key: 'transcrit', label: 'Transcrit le', controle: 'lecture' },
    { key: 'audio', label: 'Audio', controle: 'lecture' },
  ],
  decision: [
    { key: 'date', label: 'Date', controle: 'date' },
    { key: 'projet', label: 'Project', controle: 'reference', cible: 'projet' },
    { key: 'reunion', label: 'Réunion', controle: 'reference', cible: 'reunion' },
    { key: 'area', label: 'Domaine', controle: 'texte' },
    { key: 'choix', label: 'Choix', controle: 'texte' },
    { key: 'consequences', label: 'Conséquences', controle: 'texte' },
  ],
  note: [{ key: 'projet', label: 'Project', controle: 'reference', cible: 'projet' }],
  personne: [{ key: 'email', label: 'Courriel', controle: 'texte' }],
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
  entities: { area?: string }[],
): { area: string; nombre: number }[] {
  const comptes = new Map<string, number>()
  for (const e of entities) {
    const c = e.area?.trim()
    if (c) comptes.set(c, (comptes.get(c) ?? 0) + 1)
  }
  return [...comptes]
    .map(([area, nombre]) => ({ area, nombre }))
    .sort((a, b) => b.nombre - a.nombre || a.area.localeCompare(b.area, 'fr'))
}

/** Every tag in the vault with its usage count, most frequent first. */
export function inventaireTags(
  entities: { tags: string[] }[],
): { tag: string; nombre: number }[] {
  const comptes = new Map<string, number>()
  for (const e of entities) {
    // A tag repeated within one note counts once.
    for (const t of new Set(e.tags)) comptes.set(t, (comptes.get(t) ?? 0) + 1)
  }
  return [...comptes]
    .map(([tag, nombre]) => ({ tag, nombre }))
    .sort((a, b) => b.nombre - a.nombre || a.tag.localeCompare(b.tag, 'fr'))
}

/** Normalises a typed tag: lower case, spaces to hyphens, accents kept. */
export const normaliserTag = (raw: string): string =>
  raw.trim().toLowerCase().replace(/\s+/g, '-').replace(/^#+/, '')

/**
 * Applies a tag rename or merge to a list.
 * An empty target removes the tag. Duplicates created by a merge are folded.
 */
export function renommerTag(tags: string[], depuis: string, vers: string): string[] {
  const cible = normaliserTag(vers)
  const output = tags.flatMap((t) => (t === depuis ? (cible ? [cible] : []) : [t]))
  return [...new Set(output)]
}
