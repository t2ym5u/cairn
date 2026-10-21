<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { creerPlatform } from './adapters'
import { apply, load } from './domain/settings'
import type { Platform } from './ports'
import CaptureRapide from './features/quick-capture/ui/CaptureRapide.vue'
import { messageDe } from './domain/errors'
import { resoudreLocale, traducteur } from './domain/i18n'
import { catalogue } from './i18n'
import fr from './i18n/fr'
import { fournirI18n } from './ui/i18n-context'

/**
 * The capture window is a root of its own: it provides the translator as the
 * main window does. Injecting the other window's would not work — they are two
 * separate Vue applications.
 */
const i18n = computed(() => {
  const locale = resoudreLocale(load().langueUI, navigator.language)
  return { locale, t: traducteur(catalogue(locale), fr, locale) }
})
fournirI18n(i18n)
const t = i18n.value.t

const platform = shallowRef<Platform>()
const error = ref<string>()

/** Hides the window rather than closing it: reopening must be instant. */
async function close() {
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    await getCurrentWindow().hide()
  } catch {
    // Outside Tauri there is nothing to hide.
  }
}

onMounted(async () => {
  // The capture window has its own context: it reloads the settings to
  // inherit the theme.
  apply(load(), document.documentElement)
  try {
    const { platform: p } = await creerPlatform()
    platform.value = p
  } catch (e) {
    error.value = messageDe(e, t)
  }
})
</script>

<template>
  <CaptureRapide v-if="platform" :platform="platform" :close="close" />
  <p v-else-if="error" class="p-3 text-sm text-erreur">{{ error }}</p>
</template>
