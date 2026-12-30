/**
 * A subject referred to by link, the Obsidian way.
 *
 * Cairn writes `projet: projets/refonte.md` — a path. TaskNotes, and anyone
 * typing in Obsidian, writes `projet: ["[[refonte]]"]` — a list of links
 * resolved like any other link. Both have to mean the same subject, or an
 * action created in TaskNotes would count as attached to nothing.
 *
 * On reading, links are resolved to the path the domain expects. On writing,
 * a reference the plugin did not change goes back to disk exactly as it came:
 * marking an action done must not rewrite its subject from a link into a path
 * behind TaskNotes' back.
 */
import { type Entity, linkTargets, split } from './core'

// Read by the application too: one parser for both (ADR-0019).
export { linkTargets }

/** Disk keys holding references, and the entity field each one feeds. */
const FIELDS = [
  { disk: 'projet', field: 'project', many: false },
  { disk: 'projets', field: 'projects', many: true },
] as const

export interface Resolved {
  entity: Entity
  /** Puts back the disk form of every reference the caller left as it was. */
  restore: (e: Entity) => Entity
}

export function resolveReferences(
  entity: Entity,
  raw: string,
  resolve: (target: string) => string | null,
): Resolved {
  const disk = split(raw).data
  const record = entity as unknown as Record<string, unknown>
  const resolved: Record<string, unknown> = {}
  const original: Record<string, unknown> = {}

  for (const { disk: key, field, many } of FIELDS) {
    const targets = linkTargets(disk[key])
    if (!targets || !(field in record)) continue
    const paths = targets.map((t) => resolve(t) ?? t)
    resolved[field] = many ? paths : paths[0]
    original[field] = disk[key]
  }

  const entityOut = { ...record, ...resolved } as unknown as Entity
  const restore = (e: Entity): Entity => {
    const out = { ...(e as unknown as Record<string, unknown>) }
    for (const field of Object.keys(resolved)) {
      if (JSON.stringify(out[field]) === JSON.stringify(resolved[field])) {
        out[field] = original[field]
      }
    }
    return out as unknown as Entity
  }
  return { entity: entityOut, restore }
}

/**
 * The reverse, for a note the plugin creates: a subject given as a path is
 * written as a link, the form Obsidian and TaskNotes read and keep up to date
 * when the subject is renamed. `linkOf` returns `null` for a path that is not
 * a note of the vault, which is then left as written.
 */
export function referencesAsLinks(
  entity: Entity,
  linkOf: (path: string) => string | null,
  /** Only these fields; by default, all. */
  only?: (field: string) => boolean,
): Entity {
  const out = { ...(entity as unknown as Record<string, unknown>) }
  for (const { field, many } of FIELDS) {
    if (only && !only(field)) continue
    const value = out[field]
    const paths = many ? (Array.isArray(value) ? value : []) : value ? [value] : []
    if (!paths.length) continue
    const links = paths.map((p) => (typeof p === 'string' ? linkOf(p) : null))
    // All or nothing: a list mixing links and paths is one neither side reads.
    if (links.some((l) => l === null)) continue
    // Always a list, as TaskNotes writes `projects`: one shape for both writers.
    out[field] = links.map((l) => `[[${l}]]`)
  }
  return out as unknown as Entity
}
