/**
 * What features hold at the window level — the quick-capture shortcut today.
 *
 * Each is applied on its own: a combination already taken by the system is a
 * user mistake, not a crash, so it is reported and the others still apply.
 */
import { watch, type Ref, type ShallowRef } from 'vue'
import type { Settings } from '../../domain/settings'
import { enabled, FEATURES } from '../../features'
import type { Platform } from '../../ports'

export function useWindowContributions(
  platform: ShallowRef<Platform | undefined>,
  settings: Ref<Settings>,
  report: (e: unknown) => void,
) {
  async function applyWindowContributions() {
    const p = platform.value
    if (!p) return
    for (const f of FEATURES) {
      if (!f.window) continue
      try {
        await f.window.apply({
          platform: p,
          settings: settings.value,
          enabled: enabled(f, settings.value),
        })
      } catch (e) {
        report(e)
      }
    }
  }

  // Re-applied when a feature is switched, or one of its keys changes.
  watch(
    () =>
      FEATURES.flatMap((f) =>
        f.window
          ? [enabled(f, settings.value), ...f.window.keys.map((k) => settings.value[k])]
          : [],
      ),
    () => void applyWindowContributions(),
    { deep: true },
  )

  return { applyWindowContributions }
}
