<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Coffre } from '../domain/reglages'

const props = defineProps<{ coffres: Coffre[]; actif: string }>()
const emit = defineEmits<{ ouvrir: [id: string]; ajouter: [] }>()

const deplie = ref(false)

const courant = computed(() => props.coffres.find((c) => c.id === props.actif))
</script>

<template>
  <div class="relative shrink-0">
    <button
      class="flex items-center gap-1.5 rounded-md border border-forte px-2 py-1 text-xs hover:bg-survol"
      title="Changer de coffre"
      @click="deplie = !deplie"
    >
      <span class="max-w-32 truncate">{{ courant?.nom ?? 'Coffre' }}</span>
      <span class="text-faible">⌄</span>
    </button>

    <div
      v-if="deplie"
      class="absolute left-0 z-30 mt-1 w-72 rounded-lg border border-bordure bg-surface p-2 shadow-lg"
    >
      <button
        v-for="c in coffres"
        :key="c.id"
        class="block w-full rounded px-2 py-1.5 text-left hover:bg-survol"
        :class="c.id === actif ? 'bg-survol' : ''"
        @click="emit('ouvrir', c.id); deplie = false"
      >
        <span class="block truncate text-sm">{{ c.nom }}</span>
        <span class="block truncate font-mono text-xs text-faible">{{ c.chemin }}</span>
      </button>

      <p
        v-if="coffres.length > 1"
        class="mt-2 rounded-md bg-alerte-fond px-2 py-1.5 text-xs text-alerte"
      >
        Les indicateurs portent sur le coffre ouvert. Ce qui vit dans un autre
        coffre n'y est pas compté.
      </p>

      <button
        class="mt-2 w-full rounded-md border border-forte px-2 py-1 text-xs hover:bg-survol"
        @click="emit('ajouter'); deplie = false"
      >+ Ouvrir un autre coffre…</button>
    </div>
  </div>
</template>
