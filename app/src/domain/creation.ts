/**
 * Creation of typed entities. Folder and template follow from the type: that
 * is what makes the structure the tool's responsibility rather than the
 * user's discipline.
 */
import { isProject, type Entity, type EntityType, type Project } from './types'

const DOSSIER: Record<EntityType, string> = {
  projet: 'projets',
  action: 'actions',
  reunion: 'reunions',
  decision: 'decisions',
  note: 'notes',
  personne: 'personnes',
}

/** Distinct folders present in the vault, sorted. */
export const dossiersExistants = (ids: Iterable<string>): string[] => {
  const vus = new Set<string>()
  for (const id of ids) {
    const d = id.split('/').slice(0, -1).join('/')
    if (d) vus.add(d)
  }
  return [...vus].sort((a, b) => a.localeCompare(b, 'fr'))
}

/** Translation key per entity type. The `type:` value on disk never moves. */
/* ------------------------------------------------------- les contraintes */

/**
 * The first refusal this module has ever contained — and it is the point.
 *
 * ADR-0014 recorded the failure: the product's bet is that « structure is
 * carried by the data model, not by the user's discipline », and yet nothing
 * here ever said no. A model that only types and measures leaves the structure
 * resting on discipline, which is exactly what failed in Obsidian.
 *
 * A limit on open projects is the most effective anti-scatter mechanism there
 * is, for one reason: it forces a choice at the moment one is cheap to make.
 * Asking « which of these five do I stop? » when opening a sixth costs a few
 * seconds; discovering a year later that twelve are half-done costs the year.
 */
export interface Refus {
  raison: 'trop-de-projets'
  /** How many are already active, and the limit that was set. */
  actifs: number
  limite: number
  /** Least recently touched first: the recommendation, not just the list. */
  aLiberer: Project[]
}

/**
 * Whether a project may be opened — or made active again.
 *
 * Returns `null` when it may. The caller shows the refusal; refusing here
 * rather than in the interface is what makes it impossible to route around by
 * creating a project from somewhere else.
 */
export function peutOuvrirProjet(
  entities: Entity[],
  limite: number,
  /** The project being reopened, which does not count against itself. */
  sauf?: string,
): Refus | null {
  const actifs = entities
    .filter(isProject)
    .filter((p) => p.status === 'actif')
    .filter((p) => p.id !== sauf)

  if (actifs.length < limite) return null

  return {
    raison: 'trop-de-projets',
    actifs: actifs.length,
    limite,
    aLiberer: [...actifs].sort((a, b) => a.modified.localeCompare(b.modified)),
  }
}

export const LIBELLE: Record<EntityType, string> = {
  projet: 'type.projet',
  action: 'type.action',
  reunion: 'type.reunion',
  decision: 'type.decision',
  note: 'type.note',
  personne: 'type.personne',
}

/** Transliterates into a safe file identifier: accents stripped, spaces hyphenated. */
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

/** Normalises a freely typed folder: stray slashes dropped, segments transliterated. */
export function normaliserDossier(folder: string): string {
  return folder
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(slug)
    .join('/')
}

/**
 * Builds an identifier free in the vault, suffixing when needed.
 *
 * `dossier` allows filing somewhere other than the type's default folder:
 * that is what makes a personal tree possible.
 */
export function identifiant(
  type: EntityType,
  title: string,
  pris: Iterable<string>,
  folder?: string,
): string {
  const occupes = new Set(pris)
  const range = folder ? normaliserDossier(folder) : ''
  const base = `${range || DOSSIER[type]}/${slug(title)}`
  if (!occupes.has(`${base}.md`)) return `${base}.md`
  for (let n = 2; ; n++) {
    const candidat = `${base}-${n}.md`
    if (!occupes.has(candidat)) return candidat
  }
}

/** Length past which an action's title is truncated. */
const TITRE_MAX = 120

export interface ActionIssueDeNote {
  title: string
  /** Project inherited from the source note, or the note itself if it is one. */
  project?: string
  /** Body quoting the passage and linking back to its source. */
  content: string
}

/**
 * Drafts an action from a passage selected in a note.
 *
 * This is the most frequent path: an action is born while reading something.
 * The title is the passage's first sentence, the rest goes to the body — an
 * action whose title runs ten lines is unreadable in any list.
 */
export function actionDepuisNote(
  passage: string,
  source: { id: string; title: string; type: EntityType; project?: string },
): ActionIssueDeNote {
  const clean = passage.replace(/\s+/g, ' ').trim()
  const premierePhrase = clean.split(/(?<=[.!?])\s/)[0] ?? clean
  const title =
    premierePhrase.length <= TITRE_MAX
      ? premierePhrase
      : `${premierePhrase.slice(0, TITRE_MAX).replace(/\s\S*$/, '')}…`

  const corps = [`> ${clean}`, '', `Issu de [[${source.id.replace(/\.md$/i, '')}]].`]
  return {
    title,
    project: source.type === 'projet' ? source.id : source.project,
    content: `${corps.join('\n')}\n`,
  }
}

/** A fresh entity, with its type's mandatory fields already filled in. */
export function nouvelleEntite(
  type: EntityType,
  title: string,
  pris: Iterable<string>,
  folder?: string,
  maintenant = new Date(),
): Entity {
  const day = maintenant.toISOString().slice(0, 10)
  const base = {
    id: identifiant(type, title, pris, folder),
    title,
    created: day,
    modified: day,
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
      return { ...base, type, date: day, participants: [], projects: [] }
    case 'decision':
      return { ...base, type, date: day, context: '', choice: '', consequences: '' }
    case 'personne':
      return { ...base, type }
    default:
      return { ...base, type: 'note' }
  }
}
