<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import { creerPlatform } from './adapters'
import { apply, load } from './domain/settings'
import type { Platform } from './ports'
import CaptureRapide from './features/quick-capture/ui/CaptureRapide.vue'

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
    error.value = e instanceof Error ? e.message : String(e)
  }
})
</script>

<template>
  <CaptureRapide v-if="platform" :platform="platform" :close="close" />
  <p v-else-if="error" class="p-3 text-sm text-erreur">{{ error }}</p>
</template>
