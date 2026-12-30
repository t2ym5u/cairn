/**
 * What every gesture on the vault reads and writes, owned by `App.vue` and
 * handed to the composables of this folder.
 *
 * One object rather than five arguments: the gestures all need the same
 * handful of refs, and a sixth one later should not change every signature.
 */
import type { Ref, ShallowRef } from 'vue'
import type { Translator } from '../../domain/i18n'
import type { Entity } from '../../domain/types'
import { merge, without } from '../../domain/vault'
import type { Platform } from '../../ports'

export interface VaultState {
  platform: ShallowRef<Platform | undefined>
  /** The whole vault, unfiltered: link resolution and the index need all of it. */
  entities: Ref<Entity[]>
  /** The red banner. */
  error: Ref<string | undefined>
  /** A one-off confirmation — an export written, say. Cleared on the next action. */
  message: Ref<string | undefined>
  /** The interface's translator, read at each call so a language switch applies. */
  t: Translator
  /** Puts an error in the banner. */
  report: (e: unknown) => void
}

/**
 * Writes a note **as given**, then brings the index and the in-memory list in
 * line. No formatting, no recurrence: that is `write()` in `App.vue`, the path
 * for a note one is editing.
 */
export async function persist(s: VaultState, entity: Entity): Promise<Entity> {
  const plat = s.platform.value!
  const written = await plat.vault.write(entity)
  await plat.index.majEntite(written)
  s.entities.value = merge(s.entities.value, written)
  return written
}

/** Removes a note from the disk, the index and the in-memory list. */
export async function drop(s: VaultState, id: string): Promise<void> {
  const plat = s.platform.value!
  await plat.vault.remove(id)
  await plat.index.without(id)
  s.entities.value = without(s.entities.value, id)
}
