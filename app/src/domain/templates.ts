/**
 * Modèles de notes et blocs réutilisables.
 *
 * Un modèle est **une note ordinaire du coffre**, rangée dans `_modeles/`.
 * C'est volontaire : il s'édite comme le reste, reste lisible dans Obsidian et
 * survit à l'application (ADR-0001). Rien n'est codé en dur.
 *
 * Son frontmatter porte :
 * - `pourType: action` — modèle de note, proposé à la création de ce type ;
 * - `bloc: true` — fragment insérable depuis le menu « / ».
 */
import type { Entity, EntityType } from './types'

export const DOSSIER_MODELES = '_modeles'

export interface Modele {
  id: string
  name: string
  /** Type d'entité visé, pour un modèle de note. */
  pourType?: EntityType
  /** Vrai pour un fragment insérable dans une note existante. */
  block: boolean
  content: string
}

const field = (e: Entity, name: string): unknown =>
  (e as unknown as Record<string, unknown>)[name]

/** Relève les modèles parmi les entités du coffre. */
export function templates(entities: Entity[]): Modele[] {
  return entities
    .filter((e) => e.id.startsWith(`${DOSSIER_MODELES}/`))
    .map((e) => ({
      id: e.id,
      name: e.title,
      pourType: field(e, 'pourType') as EntityType | undefined,
      block: field(e, 'bloc') === true,
      content: e.content,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

export const modelesDeNote = (list: Modele[], type: EntityType): Modele[] =>
  list.filter((m) => !m.block && (m.pourType === undefined || m.pourType === type))

export const modelesDeBloc = (list: Modele[]): Modele[] => list.filter((m) => m.block)

export interface Variables {
  title?: string
  /** Horodatage de référence, pour les substitutions de date. */
  maintenant?: Date
  [key: string]: unknown
}

const deuxChiffres = (n: number) => String(n).padStart(2, '0')

/**
 * Substitue les `{{variables}}` d'un modèle.
 *
 * Une variable inconnue est **laissée telle quelle** plutôt que remplacée par
 * du vide : une coquille doit se voir dans la note produite, pas disparaître.
 */
export function appliquerModele(content: string, variables: Variables = {}): string {
  const d = variables.maintenant ?? new Date()
  const connues: Record<string, string> = {
    date: `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`,
    heure: `${deuxChiffres(d.getHours())}:${deuxChiffres(d.getMinutes())}`,
    // Variables écrites à la main dans un modèle : `{{titre}}`, pas `{{title}}`.
    titre: variables.title ?? '',
    ...Object.fromEntries(
      Object.entries(variables)
        .filter(([key, v]) => key !== 'maintenant' && v !== undefined && v !== null)
        .map(([key, v]) => [key, String(v)]),
    ),
  }
  return content.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (entier, name: string) =>
    name in connues ? connues[name] : entier,
  )
}
