<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import { creerPlatform } from './adapters'
import { apply, load } from './domain/settings'
import type { Platform } from './ports'
import CaptureRapide from './ui/CaptureRapide.vue'

const platform = shallowRef<Platform>()
const error = ref<string>()

/** Masque la fenêtre plutôt que de la fermer : la rouvrir doit être instantané. */
async function close() {
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    await getCurrentWindow().hide()
  } catch {
    // Hors Tauri, il n'y a rien à masquer.
  }
}

onMounted(async () => {
  // La fenêtre de capture a son propre context : elle recharge les réglages
  // pour en hériter le thème.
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
