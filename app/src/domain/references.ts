/**
 * A subject referred to by link, the Obsidian way.
 *
 * Cairn writes `projet: projets/refonte.md` — a path. The Obsidian plugin,
 * TaskNotes and anyone typing in Obsidian write `projet: ["[[refonte]]"]` — a
 * list of links. Both have to mean the same subject, or an action created in
 * TaskNotes would count as attached to nothing (ADR-0019: one vault format).
 *
 * Three steps, each where it belongs:
 *
 * 1. `toEntity` recognises the link form, keeps the **target** in the typed
 *    field, and remembers the disk value in `references` (`readReference`).
 * 2. The application resolves the target to the note's path, which needs the
 *    whole vault (`resolveReferences`, `resolveAll`).
 * 3. `toFile` writes the disk value back **as it came** when the reference was
 *    not changed (`restoreReferences`): marking an action done must not turn
 *    its subject from a link into a path behind TaskNotes' back.
 */
import type { Entity } from './types'

/** Typed fields holding a reference, and their key on disk. */
export const REFERENCE_FIELDS = [
  { field: 'project', disk: 'projet', many: false },
  { field: 'projects', disk: 'projets', many: true },
] as const

/** What a reference was on disk, and the value it was read as. */
export interface ReadReference {
  disk: unknown
  value: unknown
}

/** `[[a/b|alias]]`, `[[b#titre]]` → `a/b`, `b`. `null` when the value is not written as links. */
export function linkTargets(raw: unknown): string[] | null {
  const values = Array.isArray(raw) ? raw : [raw]
  const targets: string[] = []
  for (const v of values) {
    const m =
      typeof v === 'string' ? v.trim().match(/^\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]$/) : null
    if (!m) return null
    targets.push(m[1].trim())
  }
  return targets.length ? targets : null
}

/**
 * Reads the link form of a reference field: its targets, typed as the field
 * expects, or `undefined` when the disk value is not written as links.
 */
export function readReference(
  raw: unknown,
  many: boolean,
): string | string[] | undefined {
  const targets = linkTargets(raw)
  if (!targets) return undefined
  return many ? targets : targets[0]
}

const withoutMd = (path: string) => path.replace(/\.md$/i, '')
const baseName = (path: string) => withoutMd(path).split('/').pop() ?? path

/**
 * The note a link target names, among the vault's identifiers.
 *
 * A path first (`projets/refonte`, with or without `.md`), then a file name,
 * as Obsidian resolves `[[refonte]]`. Two notes of the same name are left
 * unresolved rather than guessed: a wrong subject is worse than none.
 */
export function findTarget(target: string, ids: readonly string[]): string | undefined {
  const wanted = withoutMd(target)
  const exact = ids.find((id) => withoutMd(id) === wanted)
  if (exact) return exact
  const byName = ids.filter((id) => baseName(id) === wanted)
  return byName.length === 1 ? byName[0] : undefined
}

/** Resolves an entity's link-form references to paths; others are left alone. */
export function resolveReferences(entity: Entity, ids: readonly string[]): Entity {
  if (!entity.references) return entity
  const record = { ...(entity as unknown as Record<string, unknown>) }
  const references: Record<string, ReadReference> = { ...entity.references }
  for (const [field, ref] of Object.entries(entity.references)) {
    const targets = linkTargets(ref.disk)
    if (!targets) continue
    const many = REFERENCE_FIELDS.find((f) => f.field === field)?.many ?? false
    const paths = targets.map((t) => findTarget(t, ids) ?? t)
    const value = many ? paths : paths[0]
    // Only if the field still holds what was read: a reference edited since
    // is the user's, not the disk's.
    if (JSON.stringify(record[field]) !== JSON.stringify(ref.value)) continue
    record[field] = value
    references[field] = { disk: ref.disk, value }
  }
  return { ...record, references } as unknown as Entity
}

/** Resolves every entity against the vault they belong to. */
export function resolveAll(entities: Entity[]): Entity[] {
  const ids = entities.map((e) => e.id)
  return entities.map((e) => resolveReferences(e, ids))
}

/**
 * The disk form of the references left as they were read; everything else as
 * the entity holds it. `disk` is the frontmatter about to be written, keyed in
 * French.
 */
export function restoreReferences(
  entity: Entity,
  disk: Record<string, unknown>,
): Record<string, unknown> {
  if (!entity.references) return disk
  const out = { ...disk }
  const record = entity as unknown as Record<string, unknown>
  for (const { field, disk: key } of REFERENCE_FIELDS) {
    const ref = entity.references[field]
    if (!ref) continue
    if (JSON.stringify(record[field]) === JSON.stringify(ref.value)) out[key] = ref.disk
  }
  return out
}
