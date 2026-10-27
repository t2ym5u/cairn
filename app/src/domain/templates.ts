/**
 * Note templates and reusable blocks.
 *
 * A template is **an ordinary note of the vault**, filed under `_modeles/`.
 * That is deliberate: it is edited like anything else, stays readable in
 * Obsidian and outlives the application (ADR-0001). Nothing is hard-coded.
 *
 * Its frontmatter carries:
 * - `pourType: action` — a note template, offered when creating that type;
 * - `bloc: true` — a fragment insertable from the « / » menu.
 */
import type { Entity, EntityType } from './types'

export const TEMPLATES_FOLDER = '_modeles'

export interface Template {
  id: string
  name: string
  /** Entity type targeted, for a note template. */
  pourType?: EntityType
  /** True for a fragment insertable into an existing note. */
  block: boolean
  content: string
}

const field = (e: Entity, name: string): unknown =>
  (e as unknown as Record<string, unknown>)[name]

/** Picks the templates out of the vault's entities. */
export function templates(entities: Entity[]): Template[] {
  return entities
    .filter((e) => e.id.startsWith(`${TEMPLATES_FOLDER}/`))
    .map((e) => ({
      id: e.id,
      name: e.title,
      pourType: field(e, 'pourType') as EntityType | undefined,
      block: field(e, 'bloc') === true,
      content: e.content,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

export const noteTemplates = (list: Template[], type: EntityType): Template[] =>
  list.filter((m) => !m.block && (m.pourType === undefined || m.pourType === type))

export const blockTemplates = (list: Template[]): Template[] =>
  list.filter((m) => m.block)

export interface Variables {
  title?: string
  /** Reference timestamp, for the date substitutions. */
  maintenant?: Date
  [key: string]: unknown
}

const twoDigits = (n: number) => String(n).padStart(2, '0')

/**
 * Substitutes a template's `{{variables}}`.
 *
 * An unknown variable is **left as it stands** rather than replaced by nothing:
 * a typo should show up in the resulting note, not vanish.
 */
export function applyTemplate(content: string, variables: Variables = {}): string {
  const d = variables.maintenant ?? new Date()
  const connues: Record<string, string> = {
    date: `${d.getFullYear()}-${twoDigits(d.getMonth() + 1)}-${twoDigits(d.getDate())}`,
    heure: `${twoDigits(d.getHours())}:${twoDigits(d.getMinutes())}`,
    // Variables typed by hand in a template: `{{titre}}`, not `{{title}}`.
    titre: variables.title ?? '',
    ...Object.fromEntries(
      Object.entries(variables)
        .filter(([key, v]) => key !== 'maintenant' && v !== undefined && v !== null)
        .map(([key, v]) => [key, String(v)]),
    ),
  }
  return content.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (integer, name: string) =>
    name in connues ? connues[name] : integer,
  )
}
