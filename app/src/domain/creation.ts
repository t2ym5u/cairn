/**
 * Création d'entités typées. Le dossier et le gabarit dépendent du type :
 * c'est ce qui fait que la structure est portée par l'outil et non par la
 * discipline de l'utilisateur.
 */
import type { Entity, EntityType } from './types'

const DOSSIER: Record<EntityType, string> = {
  'projet': 'projets',
  action: 'actions',
  'reunion': 'reunions',
  decision: 'decisions',
  note: 'notes',
  personne: 'personnes',
}

/** Dossiers distincts présents dans le coffre, triés. */
export const dossiersExistants = (ids: Iterable<string>): string[] => {
  const vus = new Set<string>()
  for (const id of ids) {
    const d = id.split('/').slice(0, -1).join('/')
    if (d) vus.add(d)
  }
  return [...vus].sort((a, b) => a.localeCompare(b, 'fr'))
}

export const LIBELLE: Record<EntityType, string> = {
  'projet': 'Projet',
  action: 'Action',
  'reunion': 'Réunion',
  decision: 'Décision',
  note: 'Note',
  personne: 'Personne',
}

/** Translittère en identifiant de fichier sûr : accents retirés, espaces en tirets. */
export function slug(title: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return base || 'sans-titre'
}

/** Normalise un dossier saisi librement : barres superflues retirées, segments translittérés. */
export function normaliserDossier(dossier: string): string {
  return dossier
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(slug)
    .join('/')
}

/**
 * Construit un identifiant libre dans le coffre, en suffixant si besoin.
 *
 * `dossier` permet de ranger ailleurs que dans le dossier par défaut du type :
 * c'est ce qui autorise une arborescence personnelle.
 */
export function identifiant(
  type: EntityType,
  title: string,
  pris: Iterable<string>,
  dossier?: string,
): string {
  const occupes = new Set(pris)
  const range = dossier ? normaliserDossier(dossier) : ''
  const base = `${range || DOSSIER[type]}/${slug(title)}`
  if (!occupes.has(`${base}.md`)) return `${base}.md`
  for (let n = 2; ; n++) {
    const candidat = `${base}-${n}.md`
    if (!occupes.has(candidat)) return candidat
  }
}

/** Longueur au-delà de laquelle le titre d'une action est tronqué. */
const TITRE_MAX = 120

export interface ActionIssueDeNote {
  title: string
  /** Project hérité de la note source, ou la note elle-même si c'est un projet. */
  project?: string
  /** Corps citant le passage et renvoyant vers la source. */
  content: string
}

/**
 * Prépare une action à partir d'un passage sélectionné dans une note.
 *
 * C'est le circuit le plus fréquent : une action naît en lisant quelque chose.
 * Le titre est la première phrase du passage, le reste va dans le corps — une
 * action dont le titre fait dix lignes n'est lisible dans aucune liste.
 */
export function actionDepuisNote(
  passage: string,
  source: { id: string; title: string; type: EntityType; project?: string },
): ActionIssueDeNote {
  const propre = passage.replace(/\s+/g, ' ').trim()
  const premierePhrase = propre.split(/(?<=[.!?])\s/)[0] ?? propre
  const title =
    premierePhrase.length <= TITRE_MAX
      ? premierePhrase
      : `${premierePhrase.slice(0, TITRE_MAX).replace(/\s\S*$/, '')}…`

  const corps = [`> ${propre}`, '', `Issu de [[${source.id.replace(/\.md$/i, '')}]].`]
  return {
    title,
    project: source.type === 'projet' ? source.id : source.project,
    content: `${corps.join('\n')}\n`,
  }
}

/** Entité neuve, avec les champs obligatoires de son type déjà renseignés. */
export function nouvelleEntite(
  type: EntityType,
  title: string,
  pris: Iterable<string>,
  dossier?: string,
  maintenant = new Date(),
): Entity {
  const jour = maintenant.toISOString().slice(0, 10)
  const base = {
    id: identifiant(type, title, pris, dossier),
    title,
    created: jour,
    modified: jour,
    content: '',
    links: [],
    tags: [],
  }
  switch (type) {
    case 'projet':
      return { ...base, type, status: 'actif', milestones: [] }
    case 'action':
      return { ...base, type, status: 'a-faire', origin: 'manuel' }
    case 'reunion':
      return { ...base, type, date: jour, participants: [], projects: [] }
    case 'decision':
      return { ...base, type, date: jour, context: '', choice: '', consequences: '' }
    case 'personne':
      return { ...base, type }
    default:
      return { ...base, type: 'note' }
  }
}
