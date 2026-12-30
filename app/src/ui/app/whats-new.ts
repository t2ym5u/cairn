/**
 * « What's new ». Holds the version to show releases after — empty for all of
 * them — or `null` while closed.
 *
 * Opens by itself once per version, and never over the welcome screen: the
 * first thing a new user meets is their vault, not a list of changes. Closing
 * it is what marks the version as seen, so a crash before reading it shows it
 * again.
 */
import { ref, watch, type Ref } from 'vue'
import { shouldAnnounce } from '../../domain/changelog'
import type { Settings } from '../../domain/settings'
import { RELEASES, VERSION } from '../releases'

/** @param ready true once a vault is on screen, not the welcome screen. */
export function useWhatsNew(
  ready: () => boolean,
  settings: Ref<Settings>,
  updateSettings: (patch: Partial<Settings>) => void,
) {
  const whatsNewSince = ref<string | null>(null)

  let announced = false
  watch(
    ready,
    (isReady) => {
      if (!isReady || announced) return
      announced = true
      const seen = settings.value.lastSeenVersion
      if (shouldAnnounce(RELEASES, seen, VERSION)) whatsNewSince.value = seen
    },
    { immediate: true },
  )

  /** Opens on every release, from the palette or the settings. */
  const openWhatsNew = () => {
    whatsNewSince.value = ''
  }

  function closeWhatsNew() {
    whatsNewSince.value = null
    if (settings.value.lastSeenVersion !== VERSION)
      updateSettings({ lastSeenVersion: VERSION })
  }

  return { whatsNewSince, openWhatsNew, closeWhatsNew }
}
