/**
 * The limit on open projects, as the interface meets it: a refusal shown with
 * what to free, then what was interrupted carries on.
 */
import { ref, type Ref } from 'vue'
import { canOpenProject, type Refusal } from '../../domain/creation'
import type { Settings } from '../../domain/settings'
import type { Entity } from '../../domain/types'

/**
 * @param save the normal write path, so pausing a project goes through
 *   formatting, recurrence and the index like any other edit.
 */
export function useProjectLimit(
  entities: Ref<Entity[]>,
  settings: Ref<Settings>,
  save: (entity: Entity) => Promise<void>,
) {
  /**
   * The refusal in flight: what was being attempted, and what has to be freed
   * first. `null` when nothing is blocked.
   */
  const projectRefusal = ref<{ refusal: Refusal; proceed: () => void } | null>(null)

  /**
   * Runs `action` unless the project limit says no.
   *
   * The check lives in `domain/creation.ts`, so no path into the application
   * can route around it — creating from the button, from a template or from an
   * extraction all come through here.
   */
  function underLimit(action: () => void, except?: string) {
    const refusal = canOpenProject(entities.value, settings.value.projectLimit, except)
    if (!refusal) {
      action()
      return
    }
    projectRefusal.value = { refusal, proceed: action }
  }

  /**
   * Carries on without freeing anything — `warn` mode only.
   *
   * The refusal was shown, with its list and its reason; what is refused here
   * is the finality, not the reminder.
   */
  function passLimit() {
    const proceed = projectRefusal.value?.proceed
    projectRefusal.value = null
    proceed?.()
  }

  /** Pauses a project, then resumes what the limit had interrupted. */
  async function freeProject(id: string) {
    const projet = entities.value.find((e) => e.id === id)
    const proceed = projectRefusal.value?.proceed
    projectRefusal.value = null
    if (projet) await save({ ...projet, status: 'en-pause' } as Entity)
    proceed?.()
  }

  return { projectRefusal, underLimit, passLimit, freeProject }
}
