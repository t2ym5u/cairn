/**
 * Where Cairn keeps what is *about* a vault without being *of* it: the
 * journal of operations, the semantic vectors.
 *
 * Outside the vault, on purpose (as in the application). A record about the
 * notes is not one of the notes; a cache of vectors is megabytes Git has no
 * business versioning; and `.obsidian/` is often committed or synced.
 *
 * One folder per vault, keyed by its path: two vaults must never share a
 * journal, or undoing in one would act on the other.
 */
import { createHash } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

export const dataRoot = (): string =>
  join(homedir(), 'Library', 'Application Support', 'Cairn', 'coffres')

/** `<name>-<8 hex>`: readable in the Finder, unique per path. */
export function vaultKey(vaultRoot: string): string {
  const hash = createHash('sha256').update(vaultRoot).digest('hex').slice(0, 8)
  const name = basename(vaultRoot).replace(/[^\w.-]+/g, '-') || 'coffre'
  return `${name}-${hash}`
}

export async function dataDir(vaultRoot: string): Promise<string> {
  const dir = join(dataRoot(), vaultKey(vaultRoot))
  await mkdir(dir, { recursive: true })
  return dir
}
