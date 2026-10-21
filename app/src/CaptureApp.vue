<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import { creerPlatform } from './adapters'
import { appliquer, charger } from './domain/settings'
import type { Platform } from './ports'
import CaptureRapide from './ui/CaptureRapide.vue'

const platform = shallowRef<Platform>()
const erreur = ref<string>()

/** Masque la fenêtre plutôt que de la fermer : la rouvrir doit être instantané. */
async function fermer() {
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
  appliquer(charger(), document.documentElement)
  try {
    const { platform: p } = await creerPlatform()
    platform.value = p
  } catch (e) {
    erreur.value = e instanceof Error ? e.message : String(e)
  }
})
</script>

<template>
  <CaptureRapide v-if="platform" :platform="platform" :fermer="fermer" />
  <p v-else-if="erreur" class="p-3 text-sm text-erreur">{{ erreur }}</p>
</template>
